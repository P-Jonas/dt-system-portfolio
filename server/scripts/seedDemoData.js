const db = require('../config/db');
const { generateUniqueTicket } = require('../utils/ticketGenerator');
const { runFullComparison } = require('../simulation/desEngine');

const SOURCE = 'seedDemoData:v1';
const CORE_EMAILS = ['superadmin@icct.edu.ph', 'admin@icct.edu.ph', 'staff@icct.edu.ph'];
const DEMO_USER = "u.role = 'student' AND u.full_name LIKE '[DEMO]%' AND (u.email IS NULL OR u.email NOT IN (?))";
const NAMES = [
  'Ana Reyes', 'Ben Cruz', 'Carlo Mendoza', 'Diana Santos', 'Eduardo Lim',
  'Faith Garcia', 'Gabriel Ramos', 'Hannah Bautista', 'Ivan Torres', 'Julia Navarro',
  'Kevin Dela Cruz', 'Lara Villanueva', 'Miguel Flores', 'Nicole Aquino', 'Paolo Rivera',
];
const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const COURSES = [
  'BS Information Technology', 'BS Computer Science', 'BS Criminology',
  'BS Nursing', 'BS Business Administration',
];
const TIMES = [['08:00', '09:00'], ['09:00', '10:00'], ['10:00', '11:00'], ['13:00', '14:00'], ['14:00', '15:00']];
const BATCHES = [
  { days: 0, description: '[DEMO] Batch A - Morning Session' },
  { days: 1, description: '[DEMO] Batch B - Afternoon Session' },
  { days: 3, description: '[DEMO] Batch C - Extended Session' },
];
const PARAMS = {
  totalStudents: 170, slotCapacity: 20, numSlots: 9,
  meanServiceTime: 3.5, stdServiceTime: 1.5, noShowRate: 0.10,
  processingDelay: 0.5, simulationHours: 9.5,
};
const STRATEGIES = ['manual_queue', 'fixed_capacity', 'optimized_dynamic'];
const studentId = (index) => `CA202500${String(index + 101).padStart(3, '0')}`;

async function summary(conn) {
  const [rows] = await conn.query(
    `SELECT u.full_name, u.student_id, u.ticket_number AS queue_number,
            u.year_level, u.course, b.status AS booking_status,
            DATE_FORMAT(s.test_date, '%Y-%m-%d') AS test_date
     FROM users u LEFT JOIN bookings b ON b.student_id = u.id
     LEFT JOIN time_slots ts ON ts.id = b.slot_id
     LEFT JOIN schedules s ON s.id = ts.schedule_id
     WHERE ${DEMO_USER} ORDER BY u.student_id, b.id`, [CORE_EMAILS]
  );
  console.table(rows);
}

async function reset(conn) {
  console.log('Removing existing [DEMO] data...');
  const [runs] = await conn.query("SELECT raw_data FROM simulation_runs WHERE JSON_UNQUOTE(JSON_EXTRACT(raw_data, '$.demo_source')) = ?", [SOURCE]);
  const managedSlots = [...new Set(runs.flatMap(run => {
    const data = typeof run.raw_data === 'string' ? JSON.parse(run.raw_data) : run.raw_data;
    return data.demo_slot_ids || [];
  }))];
  const slotIds = managedSlots.length ? managedSlots : [0];
  await conn.query(
    `SELECT ts.id FROM time_slots ts JOIN schedules s ON s.id = ts.schedule_id
     WHERE s.description LIKE '[DEMO]%' OR ts.id IN (?)
     OR EXISTS (SELECT 1 FROM bookings b JOIN users u ON u.id = b.student_id WHERE b.slot_id = ts.id AND ${DEMO_USER})
     FOR UPDATE`, [slotIds, CORE_EMAILS]
  );
  // Cascades from slots/history must never remove a non-demo student's booking.
  const [protectedBookings] = await conn.query(
    `SELECT b.id FROM bookings b JOIN users u ON u.id = b.student_id
     JOIN time_slots ts ON ts.id = b.slot_id JOIN schedules s ON s.id = ts.schedule_id
     WHERE (s.description LIKE '[DEMO]%' OR ts.id IN (?)) AND NOT (${DEMO_USER}) FOR UPDATE`, [slotIds, CORE_EMAILS]
  );
  const [protectedHistory] = await conn.query(
    `SELECT bh.id FROM booking_history bh JOIN bookings b ON b.id = bh.booking_id
     JOIN users u ON u.id = b.student_id
     LEFT JOIN time_slots old_ts ON old_ts.id = bh.old_slot_id
     LEFT JOIN schedules old_s ON old_s.id = old_ts.schedule_id
     LEFT JOIN time_slots new_ts ON new_ts.id = bh.new_slot_id
     LEFT JOIN schedules new_s ON new_s.id = new_ts.schedule_id
     WHERE (old_s.description LIKE '[DEMO]%' OR new_s.description LIKE '[DEMO]%'
            OR old_ts.id IN (?) OR new_ts.id IN (?))
     AND NOT (${DEMO_USER}) FOR UPDATE`, [slotIds, slotIds, CORE_EMAILS]
  );
  const [protectedOwners] = await conn.query(
    `SELECT u.id FROM users u WHERE ${DEMO_USER} AND (
       EXISTS (SELECT 1 FROM schedules s WHERE s.created_by = u.id AND COALESCE(s.description, '') NOT LIKE '[DEMO]%')
       OR EXISTS (SELECT 1 FROM reports r WHERE r.generated_by = u.id)
       OR EXISTS (SELECT 1 FROM simulation_runs sr WHERE sr.created_by = u.id)
       OR EXISTS (SELECT 1 FROM system_settings ss WHERE ss.updated_by = u.id)
     ) FOR UPDATE`, [CORE_EMAILS]
  );
  if (protectedBookings.length || protectedHistory.length || protectedOwners.length) {
    throw new Error('Reset stopped: non-demo records reference demo data. No data was deleted.');
  }
  const [affectedSlots] = await conn.query(
    `SELECT ts.id, ts.status, ts.capacity, ts.booked_count, COUNT(b.id) AS removed
     FROM time_slots ts JOIN bookings b ON b.slot_id = ts.id JOIN users u ON u.id = b.student_id
     WHERE ${DEMO_USER} GROUP BY ts.id`, [CORE_EMAILS]
  );
  await conn.query(
    `DELETE bh FROM booking_history bh JOIN bookings b ON b.id = bh.booking_id
     JOIN users u ON u.id = b.student_id WHERE ${DEMO_USER}`, [CORE_EMAILS]
  );
  await conn.query(
    `DELETE b FROM bookings b JOIN users u ON u.id = b.student_id WHERE ${DEMO_USER}`, [CORE_EMAILS]
  );
  // A demo student may have rescheduled onto a real slot. Restore its occupancy.
  for (const slot of affectedSlots) {
    const count = Math.max(0, slot.booked_count - slot.removed);
    const status = ['available', 'full'].includes(slot.status)
      ? (count >= slot.capacity ? 'full' : 'available') : slot.status;
    await conn.query('UPDATE time_slots SET booked_count = ?, status = ? WHERE id = ?', [count, status, slot.id]);
  }
  await conn.query("DELETE ts FROM time_slots ts JOIN schedules s ON s.id = ts.schedule_id WHERE s.description LIKE '[DEMO]%' OR ts.id IN (?)", [slotIds]);
  await conn.query("DELETE FROM schedules WHERE description LIKE '[DEMO]%'");
  await conn.query(`DELETE u FROM users u WHERE ${DEMO_USER}`, [CORE_EMAILS]);
  // Only remove simulations explicitly marked by this script, never prior admin runs.
  await conn.query("DELETE FROM simulation_runs WHERE JSON_UNQUOTE(JSON_EXTRACT(raw_data, '$.demo_source')) = ?", [SOURCE]);
}

async function seed(conn) {
  const [admins] = await conn.query("SELECT id FROM users WHERE email = 'admin@icct.edu.ph' AND role = 'admin'");
  if (admins.length !== 1) throw new Error('The admin@icct.edu.ph admin account must exist before seeding.');
  const adminId = admins[0].id;
  const [columns] = await conn.query("SHOW COLUMNS FROM bookings LIKE 'status'");
  const hasPendingSample = columns[0].Type.includes("'pending_sample'");
  if (!hasPendingSample) console.log('pending_sample is not supported by this database; using in_progress instead.');

  const [existing] = await conn.query(`SELECT u.id, u.student_id FROM users u WHERE ${DEMO_USER}`, [CORE_EMAILS]);
  const [existingSchedules] = await conn.query("SELECT id FROM schedules WHERE description LIKE '[DEMO]%'");
  const [existingRuns] = await conn.query("SELECT id FROM simulation_runs WHERE JSON_UNQUOTE(JSON_EXTRACT(raw_data, '$.demo_source')) = ?", [SOURCE]);
  if (existing.length || existingSchedules.length || existingRuns.length) {
    const [bookingCount] = await conn.query(
      `SELECT COUNT(*) AS count FROM bookings b JOIN users u ON u.id = b.student_id WHERE ${DEMO_USER}`, [CORE_EMAILS]
    );
    if (existing.length === 15 && existing.every(u => NAMES.some((_, i) => studentId(i) === u.student_id))
        && existingSchedules.length <= 3 && existingRuns.length === 3 && bookingCount[0].count === 15) {
      console.log('Demo data already exists; no duplicate records added. Use seed:demo:reset first to refresh dates and statuses.');
      return;
    }
    throw new Error('Partial or different [DEMO] data exists. Run npm run seed:demo:reset before seeding.');
  }

  const batches = [];
  for (const batch of BATCHES) {
    const [[date]] = await conn.query("SELECT DATE_FORMAT(DATE_ADD(CURDATE(), INTERVAL ? DAY), '%Y-%m-%d') AS value", [batch.days]);
    batches.push({ ...batch, date: date.value });
  }
  const [ids] = await conn.query('SELECT student_id FROM users WHERE student_id IN (?) FOR UPDATE', [NAMES.map((_, i) => studentId(i))]);
  if (ids.length) throw new Error(`Student IDs already exist: ${ids.map(u => u.student_id).join(', ')}. Existing accounts were not changed.`);

  console.log('Seeding 15 demo students...');
  const students = [];
  const generated = new Set();
  for (let i = 0; i < NAMES.length; i += 1) {
    let ticket;
    // The shared generator cannot see this transaction's uncommitted inserts.
    do { ticket = await generateUniqueTicket(); } while (generated.has(ticket));
    generated.add(ticket);
    const [row] = await conn.query(
      `INSERT INTO users (full_name, student_id, year_level, course, ticket_number, role, email, password)
       VALUES (?, ?, ?, ?, ?, 'student', NULL, NULL)`,
      [`[DEMO] ${NAMES[i]}`, studentId(i), YEARS[i % YEARS.length], COURSES[i % COURSES.length], ticket]
    );
    students.push(row.insertId);
  }
  console.log('Seeding 3 demo schedules with slots (reusing existing dates when present)...');
  const slots = [];
  const createdSlotIds = [];
  for (const batch of batches) {
    const [matches] = await conn.query('SELECT id, is_active, description FROM schedules WHERE test_date = ? FOR UPDATE', [batch.date]);
    let scheduleId;
    if (matches.length) {
      if (!matches[0].is_active) throw new Error(`The schedule on ${batch.date} is inactive. It was not modified.`);
      scheduleId = matches[0].id;
      console.log(`Reusing ${batch.date}: ${matches[0].description} (existing capacity and bookings preserved).`);
    } else {
      const [schedule] = await conn.query('INSERT INTO schedules (test_date, description, created_by) VALUES (?, ?, ?)', [batch.date, batch.description, adminId]);
      scheduleId = schedule.insertId;
    }
    const batchSlots = [];
    const [existingSlots] = await conn.query('SELECT * FROM time_slots WHERE schedule_id = ? ORDER BY start_time FOR UPDATE', [scheduleId]);
    for (const [start, end] of TIMES) {
      const match = existingSlots.find(slot => slot.start_time === `${start}:00` && slot.end_time === `${end}:00`);
      if (match) {
        batchSlots.push(match);
      } else {
        const overlap = existingSlots.some(slot => slot.start_time < `${end}:00` && slot.end_time > `${start}:00`);
        if (overlap) throw new Error(`Existing slot overlaps ${start}-${end} on ${batch.date}. No changes saved.`);
        const [slot] = await conn.query('INSERT INTO time_slots (schedule_id, start_time, end_time, capacity) VALUES (?, ?, ?, 10)', [scheduleId, start, end]);
        createdSlotIds.push(slot.insertId);
        batchSlots.push({ id: slot.insertId, capacity: 10, booked_count: 0, status: 'available' });
      }
    }
    const required = batch.days === 0 ? 14 : batch.days === 1 ? 1 : 0;
    const available = batchSlots.filter(slot => slot.status === 'available').reduce((sum, slot) => sum + Math.max(0, slot.capacity - slot.booked_count), 0);
    if (available < required) throw new Error(`Not enough available capacity on ${batch.date}; need ${required}, found ${available}. No changes saved.`);
    slots.push(batchSlots);
  }
  console.log(`Seeding demo bookings (5 completed, 2 in progress, 1 ${hasPendingSample ? 'pending_sample' : 'in_progress (fallback)'}, 4 scheduled, 2 missed, 1 upcoming)...`);
  const statuses = [
    ...Array(5).fill('completed'), ...Array(2).fill('in_progress'),
    hasPendingSample ? 'pending_sample' : 'in_progress',
    ...Array(4).fill('scheduled'), ...Array(2).fill('missed'), 'scheduled',
  ];
  for (let i = 0; i < students.length; i += 1) {
    const status = statuses[i];
    const batchSlots = i === 14 ? slots[1] : slots[0];
    const preferred = i === 14 ? 0 : Math.min(4, Math.floor(i / 3));
    const ordered = [...batchSlots.slice(preferred), ...batchSlots.slice(0, preferred)];
    const slot = ordered.find(candidate => candidate.status === 'available' && candidate.booked_count < candidate.capacity);
    if (!slot) throw new Error('No available demo slot. No changes saved.');
    const slotId = slot.id;
    const [[count]] = await conn.query('SELECT COUNT(*) AS count FROM bookings WHERE slot_id = ?', [slotId]);
    let start = null;
    let end = null;
    if (status === 'completed' || status === 'in_progress' || status === 'pending_sample') {
      const startMinutes = status === 'completed' ? 70 - i * 12 : 3 + (i - 5) * 2;
      const duration = 6 + (i % 4);
      const [[times]] = await conn.query(
        `SELECT DATE_FORMAT(GREATEST(TIMESTAMP(CURDATE()), DATE_SUB(NOW(), INTERVAL ? MINUTE)), '%Y-%m-%d %H:%i:%s') AS start,
                DATE_FORMAT(GREATEST(TIMESTAMP(CURDATE()), DATE_SUB(NOW(), INTERVAL ? MINUTE)), '%Y-%m-%d %H:%i:%s') AS end`,
        [startMinutes, startMinutes - duration]
      );
      start = times.start;
      end = status === 'completed' ? times.end : null;
      if (end && end <= start) throw new Error('Not enough time has elapsed today for realistic completed bookings. Retry later this morning.');
    }
    await conn.query(
      `INSERT INTO bookings (student_id, slot_id, queue_number, status, actual_start, actual_end, notes, booked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, TIMESTAMP(CURDATE()))`,
      [students[i], slotId, count.count + 1, status, start, end,
        status === 'pending_sample' ? '[DEMO] Waiting to provide a sample.' : '[DEMO] Thesis presentation booking.']
    );
    await conn.query("UPDATE time_slots SET booked_count = ?, status = IF(? >= capacity, 'full', 'available') WHERE id = ?", [count.count + 1, count.count + 1, slotId]);
    slot.booked_count = count.count + 1;
  }
  console.log('Running demo simulation...');
  const comparison = runFullComparison(PARAMS);
  for (const strategy of STRATEGIES) {
    const r = comparison[strategy];
    await conn.query(
      `INSERT INTO simulation_runs
       (strategy, slot_capacity, arrival_rate, service_rate, no_show_rate, avg_wait_time,
        max_queue_length, throughput, utilization, efficiency_score, total_students,
        completed_students, missed_students, simulation_duration, raw_data, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [strategy, PARAMS.slotCapacity, PARAMS.totalStudents / (PARAMS.simulationHours * 60),
        1 / PARAMS.meanServiceTime, PARAMS.noShowRate, r.avg_wait_time, r.max_queue_length,
        r.throughput, r.utilization, r.efficiency_score, r.total_students, r.completed_students,
        r.missed_students, PARAMS.simulationHours * 60,
        JSON.stringify({ demo_source: SOURCE, demo_slot_ids: createdSlotIds, params: PARAMS, timeline: r.timeline, queueHistory: r.queueHistory }), adminId]
    );
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--reset')) throw new Error('Usage: node scripts/seedDemoData.js [--reset]');
  const conn = await db.getConnection();
  let locked = false;
  try {
    const [[lock]] = await conn.query("SELECT GET_LOCK(CONCAT(DATABASE(), ':seedDemoData'), 0) AS acquired");
    if (!lock.acquired) throw new Error('Another demo seeder is running. Retry after it finishes.');
    locked = true;
    await conn.beginTransaction();
    if (args.includes('--reset')) await reset(conn);
    else await seed(conn);
    await conn.commit();
    console.log(args.includes('--reset') ? 'Demo data cleared.' : 'Demo data seeded successfully.');
    if (!args.includes('--reset')) await summary(conn);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    if (locked) await conn.query("SELECT RELEASE_LOCK(CONCAT(DATABASE(), ':seedDemoData'))");
    conn.release();
  }
}

main().catch(err => {
  console.error(`Demo seeder failed: ${err.message}`);
  process.exitCode = 1;
}).finally(async () => {
  await db.end();
});
