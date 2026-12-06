// Integration check against the configured database. Leaves a fresh demo dataset.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { writeFileSync } = require('node:fs');
const path = require('node:path');
const db = require('../config/db');

const TABLES = ['users', 'schedules', 'time_slots', 'bookings', 'booking_history', 'simulation_runs', 'reports', 'system_settings'];
const transcript = [];
function log(message) {
  console.log(message);
  transcript.push(message);
}
const fingerprint = row => createHash('sha256').update(JSON.stringify(row)).digest('hex');

async function snapshot() {
  const result = {};
  for (const table of TABLES) {
    const [rows] = await db.query(`SELECT * FROM ${table} ORDER BY id`);
    result[table] = rows;
  }
  return result;
}

function run(reset = false) {
  const args = ['scripts/seedDemoData.js', ...(reset ? ['--reset'] : [])];
  log(`\n> node ${args.join(' ')}`);
  const result = spawnSync(process.execPath, args, {
    cwd: path.resolve(__dirname, '..'), encoding: 'utf8', timeout: 120000,
  });
  log(result.stdout || '');
  if (result.stderr) log(result.stderr);
  assert.ifError(result.error);
  assert.equal(result.status, 0, 'Seeder must exit successfully');
}

async function verifyPreserved(baseline, seeded) {
  const current = await snapshot();
  for (const table of TABLES) {
    const byId = new Map(current[table].map(row => [row.id, row]));
    for (const original of baseline[table]) {
      const actual = byId.get(original.id);
      assert.ok(actual, `${table} #${original.id} must be preserved`);
      const expected = { ...original };
      if (seeded && table === 'time_slots') {
        const [[added]] = await db.query(
          "SELECT COUNT(*) AS count FROM bookings b JOIN users u ON u.id=b.student_id WHERE b.slot_id=? AND u.role='student' AND u.full_name LIKE '[DEMO]%'", [original.id]
        );
        expected.booked_count += added.count;
        if (added.count) expected.status = expected.booked_count >= expected.capacity ? 'full' : 'available';
      }
      assert.equal(fingerprint(actual), fingerprint(expected), `${table} #${original.id} must retain its original data`);
    }
    if (!seeded) assert.equal(current[table].length, baseline[table].length, `${table} must return to its original row count after reset`);
  }
  log('PASS: All pre-existing records preserved (only demo occupancy changes while seeded).');
}

async function verifyDemo() {
  const [students] = await db.query("SELECT * FROM users WHERE role='student' AND full_name LIKE '[DEMO]%' ORDER BY student_id");
  assert.equal(students.length, 15);
  assert.equal(new Set(students.map(s => s.ticket_number)).size, 15);
  for (const student of students) {
    assert.match(student.student_id, /^CA\d{9}$/);
    assert.match(student.ticket_number, /^DT-[A-Z2-9]{6}$/);
    assert.equal(student.email, null);
    assert.equal(student.password, null);
    assert.ok(student.year_level && student.course);
  }
  log('PASS: 15 passwordless demo students with unique valid IDs and Queue Numbers.');
  const [[column]] = await db.query("SHOW COLUMNS FROM bookings LIKE 'status'");
  const pending = column.Type.includes("'pending_sample'");
  const [bookings] = await db.query(
    `SELECT b.*, DATEDIFF(s.test_date, CURDATE()) AS day_offset,
            TIMESTAMPDIFF(MINUTE, b.actual_start, b.actual_end) AS duration,
            DATE(b.actual_start) = CURDATE() AS starts_today,
            b.actual_start <= NOW() AS started_in_past
     FROM bookings b JOIN users u ON u.id=b.student_id
     JOIN time_slots ts ON ts.id=b.slot_id JOIN schedules s ON s.id=ts.schedule_id
     WHERE u.role='student' AND u.full_name LIKE '[DEMO]%'`
  );
  assert.equal(bookings.length, 15);
  const counts = {};
  for (const b of bookings) {
    counts[b.status] = (counts[b.status] || 0) + 1;
    if (b.status === 'completed') {
      assert.ok(b.duration > 0 && b.duration <= 10 && b.starts_today && b.started_in_past);
    } else {
      assert.equal(b.actual_end, null);
      if (['in_progress', 'pending_sample'].includes(b.status)) assert.ok(b.actual_start && b.starts_today && b.started_in_past);
      else assert.equal(b.actual_start, null);
    }
  }
  assert.deepEqual(counts, { completed: 5, in_progress: pending ? 2 : 3, ...(pending ? { pending_sample: 1 } : {}), scheduled: 5, missed: 2 });
  assert.equal(bookings.filter(b => b.day_offset === 0).length, 14);
  assert.equal(bookings.filter(b => b.day_offset === 1 && b.status === 'scheduled').length, 1);
  log('PASS: Exact booking status distribution, 14 today + 1 tomorrow, valid service timestamps.');
  const [slots] = await db.query(
    `SELECT ts.*, DATEDIFF(s.test_date, CURDATE()) AS day_offset,
            (SELECT COUNT(*) FROM bookings b WHERE b.slot_id=ts.id) AS actual_count,
            (SELECT COUNT(DISTINCT queue_number) FROM bookings b WHERE b.slot_id=ts.id) AS distinct_queue_numbers
     FROM time_slots ts JOIN schedules s ON s.id=ts.schedule_id
     WHERE s.test_date IN (CURDATE(), DATE_ADD(CURDATE(), INTERVAL 1 DAY), DATE_ADD(CURDATE(), INTERVAL 3 DAY))`
  );
  for (const day of [0, 1, 3]) assert.ok(slots.filter(s => s.day_offset === day).length >= 5);
  for (const s of slots) {
    assert.equal(s.booked_count, s.actual_count);
    assert.ok(s.booked_count <= s.capacity);
    assert.equal(s.actual_count, s.distinct_queue_numbers);
  }
  log('PASS: Five standard slots per date, accurate occupancy, no overbooking or duplicate slot queue positions.');
  const [runs] = await db.query("SELECT * FROM simulation_runs WHERE JSON_UNQUOTE(JSON_EXTRACT(raw_data, '$.demo_source')) = 'seedDemoData:v1'");
  assert.equal(runs.length, 3);
  assert.equal(new Set(runs.map(r => r.strategy)).size, 3);
  const [[admin]] = await db.query("SELECT id FROM users WHERE email='admin@icct.edu.ph'");
  for (const r of runs) {
    assert.equal(r.created_by, admin.id);
    const data = typeof r.raw_data === 'string' ? JSON.parse(r.raw_data) : r.raw_data;
    assert.equal(data.params.totalStudents, 170);
    assert.equal(data.params.simulationHours, 9.5);
    assert.ok(Array.isArray(data.timeline) && Array.isArray(data.queueHistory));
  }
  log('PASS: Three demo simulation strategies saved under the existing admin account.');
}

async function main() {
  const [[existing]] = await db.query("SELECT COUNT(*) AS count FROM users WHERE full_name LIKE '[DEMO]%'");
  if (existing.count) throw new Error('Run seed:demo:reset before this verification so a clean preservation baseline can be captured.');
  const baseline = await snapshot();
  const core = baseline.users.filter(u => ['superadmin@icct.edu.ph', 'admin@icct.edu.ph', 'staff@icct.edu.ph'].includes(u.email));
  assert.equal(core.length, 3, 'All three core accounts must exist');
  log(`Baseline: ${baseline.users.filter(u => u.role === 'student').length} existing students; all three core accounts present.`);
  run(true);
  await verifyPreserved(baseline, false);
  run();
  await verifyDemo();
  await verifyPreserved(baseline, true);
  const seeded = await snapshot();
  run();
  const repeated = await snapshot();
  assert.equal(fingerprint(repeated), fingerprint(seeded), 'Repeating seed must not add or change any rows');
  log('PASS: Repeating seed without reset is a no-op.');
  run(true);
  await verifyPreserved(baseline, false);
  run();
  await verifyDemo();
  await verifyPreserved(baseline, true);
  log('PASS: Reset + seed repeated successfully. Fresh demo data remains ready for the presentation.');
}

main().catch(err => {
  log(`FAIL: ${err.message}`);
  process.exitCode = 1;
}).finally(async () => {
  writeFileSync(path.resolve(__dirname, '../demo-seed-verification.log'), `${transcript.join('\n')}\n`);
  await db.end();
});
