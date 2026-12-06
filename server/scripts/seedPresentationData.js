const fs = require('node:fs');
const path = require('node:path');
const db = require('../config/db');
const { generateUniqueTicket } = require('../utils/ticketGenerator');

const DATE = '2026-11-03';
const TOTAL_STUDENTS = 300;
const COURSES = ['BS Information Technology', 'BS Computer Science'];
const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const FIRST = ['Ana', 'Ben', 'Carlo', 'Diana', 'Eduardo', 'Faith', 'Gabriel', 'Hannah', 'Ivan', 'Julia', 'Kevin', 'Lara', 'Miguel', 'Nicole', 'Paolo', 'Rosa', 'Samuel', 'Teresa', 'Victor', 'Wendy'];
const LAST = ['Reyes', 'Cruz', 'Mendoza', 'Santos', 'Lim', 'Garcia', 'Ramos', 'Bautista', 'Torres', 'Navarro', 'Flores', 'Aquino', 'Rivera', 'Castillo', 'Lopez'];
const OWN_USER = "role = 'student' AND email IS NULL AND full_name LIKE '[PRES]%' AND student_id BETWEEN 'CA202690001' AND 'CA202690300'";
const studentId = i => `CA2026${90001 + i}`;
const nextDay = date => new Date(Date.parse(`${date}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);

function options(args) {
  const opt = { date: DATE, state: 'fresh', at: '13:00', reset: false };
  for (const arg of args) {
    if (arg === '--reset') opt.reset = true;
    else {
      const match = /^--(date|state|at)=(.+)$/.exec(arg);
      if (!match) throw new Error(`Unknown argument: ${arg}`);
      opt[match[1]] = match[2];
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(opt.date) || !Number.isFinite(Date.parse(`${opt.date}T00:00:00Z`)) || new Date(`${opt.date}T00:00:00Z`).toISOString().slice(0, 10) !== opt.date) throw new Error('Invalid --date; use YYYY-MM-DD.');
  if (!['fresh', 'snapshot'].includes(opt.state)) throw new Error('Invalid --state.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(opt.at)) throw new Error('Invalid --at; use HH:MM.');
  return opt;
}

function randomSource() {
  let seed = 20261103;
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}

async function preflight(conn, opt) {
  const [dates] = await conn.query('SELECT id, description FROM schedules WHERE test_date IN (?, ?) FOR UPDATE', [opt.date, nextDay(opt.date)]);
  if (dates.some(s => !(s.description || '').startsWith('[PRES]'))) throw new Error('A requested date belongs to an existing non-presentation schedule. No changes made.');
  const [collisions] = await conn.query(`SELECT id FROM users WHERE student_id IN (?) AND NOT (${OWN_USER}) FOR UPDATE`, [Array.from({ length: TOTAL_STUDENTS }, (_, i) => studentId(i))]);
  if (collisions.length) throw new Error('A presentation Student ID is already in use by another account.');
}

async function reset(conn) {
  const [schedules] = await conn.query("SELECT id FROM schedules WHERE description LIKE '[PRES]%' FOR UPDATE");
  const [users] = await conn.query(`SELECT id FROM users WHERE ${OWN_USER} FOR UPDATE`);
  const userIds = users.length ? users.map(u => u.id) : [0];
  const scheduleIds = schedules.length ? schedules.map(s => s.id) : [0];
  const [slots] = await conn.query('SELECT id FROM time_slots WHERE schedule_id IN (?) FOR UPDATE', [scheduleIds]);
  const slotIds = slots.length ? slots.map(s => s.id) : [0];
  const [foreignBookings] = await conn.query('SELECT id FROM bookings WHERE slot_id IN (?) AND student_id NOT IN (?) FOR UPDATE', [slotIds, userIds]);
  const [foreignHistory] = await conn.query(`SELECT h.id FROM booking_history h JOIN bookings b ON b.id = h.booking_id WHERE (h.old_slot_id IN (?) OR h.new_slot_id IN (?) OR h.changed_by IN (?)) AND b.student_id NOT IN (?) FOR UPDATE`, [slotIds, slotIds, userIds, userIds]);
  const [owners] = await conn.query(`SELECT id FROM users WHERE id IN (?) AND (
    EXISTS (SELECT 1 FROM schedules WHERE created_by = users.id)
    OR EXISTS (SELECT 1 FROM reports WHERE generated_by = users.id)
    OR EXISTS (SELECT 1 FROM simulation_runs WHERE created_by = users.id)
    OR EXISTS (SELECT 1 FROM system_settings WHERE updated_by = users.id))`, [userIds]);
  const [outsideBookings] = await conn.query('SELECT id FROM bookings WHERE student_id IN (?) AND slot_id NOT IN (?)', [userIds, slotIds]);
  if (foreignBookings.length || foreignHistory.length || owners.length || outsideBookings.length) throw new Error('Reset stopped: presentation data has links to records outside this dataset. No changes made.');
  await conn.query('DELETE h FROM booking_history h JOIN bookings b ON b.id = h.booking_id WHERE b.student_id IN (?)', [userIds]);
  await conn.query('DELETE FROM bookings WHERE student_id IN (?)', [userIds]);
  await conn.query('DELETE FROM time_slots WHERE id IN (?)', [slotIds]);
  await conn.query('DELETE FROM schedules WHERE id IN (?)', [scheduleIds]);
  await conn.query('DELETE FROM users WHERE id IN (?)', [userIds]);
  console.log('Removed only managed presentation data.');
}

async function seed(conn, opt) {
  const [[existing]] = await conn.query(`SELECT COUNT(*) AS n FROM users WHERE ${OWN_USER}`);
  const [dates] = await conn.query("SELECT id FROM schedules WHERE test_date IN (?, ?) AND description LIKE '[PRES]%'", [opt.date, nextDay(opt.date)]);
  if (existing.n || dates.length) {
    const [[bookings]] = await conn.query(`SELECT COUNT(*) AS n FROM bookings b JOIN time_slots t ON t.id=b.slot_id JOIN schedules s ON s.id=t.schedule_id WHERE s.test_date=? AND b.student_id IN (SELECT id FROM users WHERE ${OWN_USER})`, [opt.date]);
    if (existing.n === TOTAL_STUDENTS && dates.length === 2 && bookings.n === TOTAL_STUDENTS) {
      console.log('Presentation dataset already exists: no changes. Use --reset before changing date/state.');
      return;
    }
    throw new Error('Partial presentation data or a different presentation date exists. Use --reset.');
  }
  const [[admin]] = await conn.query("SELECT id FROM users WHERE email='admin@icct.edu.ph' AND role='admin'");
  if (!admin) throw new Error('Existing admin@icct.edu.ph account is required.');
  const slots = [];
  for (const [date, description, capacity] of [[opt.date, '[PRES] IT & CS Drug Test Day', 35], [nextDay(opt.date), '[PRES] Live Demo Day (no bookings)', 20]]) {
    const [s] = await conn.query('INSERT INTO schedules (test_date,description,created_by) VALUES (?,?,?)', [date, description, admin.id]);
    for (let i = 0; i < 9; i++) {
      const [t] = await conn.query('INSERT INTO time_slots (schedule_id,start_time,end_time,capacity) VALUES (?,?,?,?)', [s.insertId, `${String(8 + i).padStart(2, '0')}:00`, `${String(9 + i).padStart(2, '0')}:00`, capacity]);
      if (date === opt.date) slots.push(t.insertId);
    }
  }
  const random = randomSource();
  const students = Array.from({ length: TOTAL_STUDENTS }, (_, i) => ({ i, order: random() }));
  students.sort((a, b) => a.order - b.order);
  const [[clock]] = await conn.query('SELECT NOW() AS now');
  const counts = Array(9).fill(0);
  const at = Number(opt.at.slice(0, 2)) * 60 + Number(opt.at.slice(3));
  const tickets = new Set();
  for (let rank = 0; rank < students.length; rank++) {
    const item = students[rank];
    const i = item.i;
    const year = Math.floor(i / 75);
    const course = (i % 75 + year) % 2;
    const fullName = `[PRES] ${FIRST[i % FIRST.length]} ${String.fromCharCode(65 + i % 26)}. ${LAST[Math.floor(i / FIRST.length)]}`;
    let ticket;
    do { ticket = await generateUniqueTicket(); } while (tickets.has(ticket));
    tickets.add(ticket);
    const [u] = await conn.query('INSERT INTO users (student_id,full_name,year_level,course,ticket_number,role,email,password) VALUES (?,?,?,?,?,\'student\',NULL,NULL)', [studentId(i), fullName, YEARS[year], COURSES[course], ticket]);
    const slot = rank % 9;
    const position = ++counts[slot];
    let status = 'scheduled';
    if (opt.state === 'snapshot') {
      if ((9 + slot) * 60 <= at) status = position <= 2 ? 'missed' : 'completed';
      else if ((8 + slot) * 60 <= at) status = position <= 5 ? 'completed' : position === 6 ? 'pending_sample' : position === 7 ? 'in_progress' : 'scheduled';
    }
    // Sorting the random draws preserves the queue's booking-time order.
    const bookedAt = new Date(clock.now.getTime() - (1 - item.order) * 7 * 86400000);
    await conn.query('INSERT INTO bookings (student_id,slot_id,queue_number,status,booked_at,actual_start,actual_end) VALUES (?,?,?,?,?,NULL,NULL)', [u.insertId, slots[slot], position, status, bookedAt]);
  }
  for (let i = 0; i < slots.length; i++) await conn.query("UPDATE time_slots SET booked_count=?,status=IF(? >= capacity,'full','available') WHERE id=?", [counts[i], counts[i], slots[i]]);
}

async function output(conn, opt) {
  const [roster] = await conn.query(`SELECT u.student_id,u.full_name,u.year_level,u.course,u.ticket_number,CONCAT(t.start_time,'-',t.end_time) AS slot,b.queue_number,b.status FROM users u JOIN bookings b ON b.student_id=u.id JOIN time_slots t ON t.id=b.slot_id JOIN schedules s ON s.id=t.schedule_id WHERE s.test_date=? AND u.full_name LIKE '[PRES]%' ORDER BY u.student_id`, [opt.date]);
  if (!roster.length) return;
  for (const key of ['course', 'year_level', 'status', 'slot']) {
    const counts = {};
    for (const r of roster) counts[r[key]] = (counts[r[key]] || 0) + 1;
    console.log(key, counts);
  }
  console.log('Each presentation slot has capacity 35; next-day demo slots have capacity 20 and zero seeded bookings.');
  console.table(roster.slice(0, 5));
  const fields = Object.keys(roster[0]);
  const quote = v => `"${String(v).replaceAll('"', '""')}"`;
  const directory = path.join(__dirname, 'output');
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'presentation-roster.csv'), [fields, ...roster.map(r => fields.map(f => r[f]))].map(row => row.map(quote).join(',')).join('\r\n') + '\r\n');
  console.log('Roster exported to scripts/output/presentation-roster.csv (tickets are access credentials).');
}

async function main() {
  const opt = options(process.argv.slice(2));
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await preflight(conn, opt);
    if (opt.reset) await reset(conn);
    else await seed(conn, opt);
    await conn.commit();
    if (opt.state === 'snapshot') console.log('WARNING: Snapshot statuses are fictional display placeholders. Do not cite them as research results.');
    if (!opt.reset) await output(conn, opt);
  } catch (e) { await conn.rollback(); throw e; }
  finally { conn.release(); }
}

main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => db.end());
