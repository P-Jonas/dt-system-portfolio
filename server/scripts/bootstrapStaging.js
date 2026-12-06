const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const connectionOptions = require('../config/mysqlOptions');
require('dotenv').config();

async function main() {
  const { DB_NAME, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD } = process.env;
  assert.equal(DB_NAME, 'dt_staging', 'This setup only targets a new database named dt_staging.');
  assert.match(BOOTSTRAP_ADMIN_EMAIL || '', /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    'Set BOOTSTRAP_ADMIN_EMAIL to a valid email.');
  assert.ok(BOOTSTRAP_ADMIN_PASSWORD?.length >= 16 && Buffer.byteLength(BOOTSTRAP_ADMIN_PASSWORD) <= 72,
    'Set a unique bootstrap password of at least 16 characters and no more than 72 bytes.');
  const sql = fs.readFileSync(path.join(__dirname, '../config/schema.sql'), 'utf8')
    .replace(/^CREATE DATABASE .*;\r?\nUSE dt_system;\r?\n/m, '')
    .replace(/^INSERT INTO users\b[\s\S]*?;\s*/m, '');
  assert.doesNotMatch(sql, /^\s*(?:CREATE\s+(?:DATABASE|SCHEMA)|USE|INSERT\s+INTO\s+users)\b/im);

  const connection = await mysql.createConnection({ ...connectionOptions(), multipleStatements: true });
  try {
    const [[{ total }]] = await connection.query(
      'SELECT COUNT(*) AS total FROM information_schema.tables WHERE table_schema = DATABASE()');
    assert.equal(Number(total), 0, 'Staging database is not empty. No changes were made.');

    // Execute the trusted schema as one batch so its session variables and prepared statements stay together.
    await connection.query(sql);
    await connection.execute('INSERT INTO users (full_name, email, password, role) VALUES (?, ?, ?, ?)',
      ['Staging Super Admin', BOOTSTRAP_ADMIN_EMAIL, await bcrypt.hash(BOOTSTRAP_ADMIN_PASSWORD, 12), 'superadmin']);
    console.log('Staging schema and first super admin created. Remove the bootstrap secrets.');
  } finally {
    await connection.end();
  }
}

main().catch(error => {
  console.error(error.code === 'ERR_ASSERTION' ? error.message : error.code || error.message);
  process.exitCode = 1;
});
