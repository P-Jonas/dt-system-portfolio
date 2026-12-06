const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const mysql = require('mysql2/promise');
require('dotenv').config();

const database = `dt_pres_verify_${Date.now()}`;
const date = '2026-11-03';
let conn;
function run(file, args = [], expected = 0) {
  const r = spawnSync(process.execPath, [path.join(__dirname, file), ...args], {
    cwd: path.join(__dirname, '..'), env: { ...process.env, DB_NAME: database }, encoding: 'utf8', timeout: 120000,
  });
  assert.ifError(r.error);
  assert.equal(r.status, expected, `${file}: ${r.stdout}\n${r.stderr}`);
  return r.stdout + r.stderr;
}
async function roster() {
  const [r] = await conn.query(`SELECT u.student_id,u.full_name,u.course,u.year_level,t.start_time,b.queue_number,b.status FROM users u JOIN bookings b ON b.student_id=u.id JOIN time_slots t ON t.id=b.slot_id ORDER BY u.student_id`);
  return r;
}
async function main() {
  conn = await mysql.createConnection({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '', multipleStatements: true });
  const schema = fs.readFileSync(path.join(__dirname, '../config/schema.sql'), 'utf8').replaceAll('dt_system', database);
  await conn.query(schema);
  console.log(`Isolated database: ${database}`);
  run('verifyDemoSeed.js');
  console.log('PASS unchanged demo verifier (isolated database).');
  run('seedDemoData.js', ['--reset']);
  const [baseline] = await conn.query('SELECT * FROM users ORDER BY id');
  run('seedPresentationData.js');
  const first = await roster();
  assert.equal(first.length, 300);
  assert.equal(new Set(first.map(r => r.student_id)).size, 300);
  for (const r of first) assert.match(r.student_id, /^CA\d{9}$/);
  for (const course of ['BS Information Technology', 'BS Computer Science']) assert.equal(first.filter(r => r.course === course).length, 150);
  for (const year of ['1st Year', '2nd Year', '3rd Year', '4th Year']) assert.equal(first.filter(r => r.year_level === year).length, 75);
  const [slots] = await conn.query('SELECT t.*,COUNT(b.id) AS n FROM time_slots t LEFT JOIN bookings b ON b.slot_id=t.id GROUP BY t.id ORDER BY t.id');
  assert.equal(slots.length, 18);
  for (const s of slots) {
    assert.equal(s.booked_count, s.n);
    assert.ok(s.n <= s.capacity);
    const [b] = await conn.query('SELECT * FROM bookings WHERE slot_id=? ORDER BY booked_at,id', [s.id]);
    assert.deepEqual(b.map(x => x.queue_number), Array.from({ length: b.length }, (_, i) => i + 1));
    assert.ok(b.every(x => x.actual_start === null && x.actual_end === null && x.status === 'scheduled'));
    assert.ok(b.every(x => new Date(x.booked_at) <= new Date()));
  }
  console.log('PASS 300 students; correct course/year counts; 18 slots; valid occupancy, queue order, and null timings.');
  const [before] = await conn.query('SELECT * FROM users ORDER BY id');
  assert.match(run('seedPresentationData.js'), /no changes/);
  const [after] = await conn.query('SELECT * FROM users ORDER BY id');
  assert.deepEqual(after, before);
  run('seedPresentationData.js', ['--reset']);
  run('seedPresentationData.js');
  assert.deepEqual(await roster(), first);
  console.log('PASS repeat seed is a no-op; reset/reseed reproduces stable roster fields (tickets/timestamps excluded).');
  const [foreign] = await conn.query("INSERT INTO users (full_name,role) VALUES ('External Test Student','student')");
  const [[currentSlot]] = await conn.query('SELECT MIN(id) AS id FROM time_slots');
  const [booking] = await conn.query("INSERT INTO bookings (student_id,slot_id,queue_number,status) VALUES (?,?,35,'scheduled')", [foreign.insertId, currentSlot.id]);
  assert.match(run('seedPresentationData.js', ['--reset'], 1), /outside this dataset/);
  const [[kept]] = await conn.query('SELECT COUNT(*) AS n FROM bookings WHERE id=?', [booking.insertId]);
  assert.equal(kept.n, 1);
  await conn.query('DELETE FROM bookings WHERE id=?', [booking.insertId]);
  await conn.query('DELETE FROM users WHERE id=?', [foreign.insertId]);
  console.log('PASS reset refuses non-presentation bookings and leaves them intact.');
  run('seedPresentationData.js', ['--reset']);
  run('seedPresentationData.js', ['--state=snapshot', '--at=13:00']);
  const [[timings]] = await conn.query('SELECT COUNT(*) AS n FROM bookings WHERE actual_start IS NOT NULL OR actual_end IS NOT NULL');
  assert.equal(timings.n, 0);
  assert.ok((await roster()).some(r => r.status === 'pending_sample'));
  run('seedPresentationData.js', ['--reset']);
  await conn.query("INSERT INTO schedules (test_date,description) VALUES ('2026-11-04','External schedule')");
  assert.match(run('seedPresentationData.js', [], 1), /non-presentation schedule/);
  const [preserved] = await conn.query('SELECT * FROM users ORDER BY id');
  assert.deepEqual(preserved, baseline);
  console.log('PASS snapshot has null timings; second-date collision aborts; baseline accounts preserved.');
  console.log('PRESENTATION SEED VERIFICATION PASSED');
}
main().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => {
  if (conn) { await conn.query(`DROP DATABASE IF EXISTS \`${database}\``); await conn.end(); }
});
