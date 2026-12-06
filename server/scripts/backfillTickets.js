const db = require('../config/db');
const { generateUniqueTicket } = require('../utils/ticketGenerator');

async function backfill() {
  const [students] = await db.query(
    `SELECT id FROM users WHERE role = 'student' AND ticket_number IS NULL`
  );
  console.log(`Found ${students.length} students without a ticket number.`);

  for (const student of students) {
    const ticket = await generateUniqueTicket();
    await db.query(
      'UPDATE users SET ticket_number = ? WHERE id = ?',
      [ticket, student.id]
    );
    console.log(`Assigned ${ticket} to user id ${student.id}`);
  }

  console.log('Backfill complete.');
  process.exit(0);
}

backfill().catch((err) => {
  console.error(err);
  process.exit(1);
});
