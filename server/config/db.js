// server/config/db.js
const mysql = require('mysql2/promise');
require('dotenv').config();
const connectionOptions = require('./mysqlOptions');

const pool = mysql.createPool({
  ...connectionOptions(),
  waitForConnections: true,
  connectionLimit: 50,
  queueLimit: 100,
});

// Test connection
async function testConnection() {
  try {
    const conn = await pool.getConnection();
    console.log('✅ MySQL connected successfully');
    conn.release();
  } catch (err) {
    console.error('❌ MySQL connection failed:', err.message);
    process.exit(1);
  }
}

testConnection();

module.exports = pool;
