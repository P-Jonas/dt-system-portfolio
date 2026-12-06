const db = require('../config/db');

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// Excludes O, 0, I, and 1 to avoid ambiguity.

function randomTicketSuffix() {
  let result = '';
  for (let i = 0; i < 6; i += 1) {
    result += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return result;
}

async function generateUniqueTicket() {
  let ticket;
  let exists;

  do {
    ticket = `DT-${randomTicketSuffix()}`;
    const [rows] = await db.query(
      'SELECT id FROM users WHERE ticket_number = ?',
      [ticket]
    );
    exists = rows.length > 0;
  } while (exists);

  return ticket;
}

module.exports = { generateUniqueTicket };
