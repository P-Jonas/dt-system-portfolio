// server/controllers/bookingsController.js
const db = require('../config/db');

// POST /api/bookings/book
const bookSlot = async (req, res) => {
  const { slot_id } = req.body;
  const student_id = req.user.id;

  if (!slot_id) return res.status(400).json({ message: 'slot_id is required.' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Lock and check slot
    const [slots] = await conn.query(
      'SELECT * FROM time_slots WHERE id = ? FOR UPDATE',
      [slot_id]
    );
    if (slots.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Slot not found.' });
    }

    const slot = slots[0];
    if (slot.status !== 'available') {
      await conn.rollback();
      return res.status(409).json({ message: 'This slot is not available.' });
    }
    if (slot.booked_count >= slot.capacity) {
      await conn.rollback();
      return res.status(409).json({ message: 'This slot is full.' });
    }

    // Check if student already has an active booking
    const [existingBooking] = await conn.query(
      `SELECT b.id FROM bookings b
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       WHERE b.student_id = ? AND b.status IN ('scheduled','pending','in_progress','pending_sample')
       AND s.test_date >= CURDATE()`,
      [student_id]
    );
    if (existingBooking.length > 0) {
      await conn.rollback();
      return res.status(409).json({ message: 'You already have an active booking.' });
    }

    // Assign queue number
    const [queueCount] = await conn.query(
      'SELECT COUNT(*) as cnt FROM bookings WHERE slot_id = ?',
      [slot_id]
    );
    const queue_number = queueCount[0].cnt + 1;

    // Insert booking
    const [bookResult] = await conn.query(
      'INSERT INTO bookings (student_id, slot_id, queue_number, status) VALUES (?, ?, ?, ?)',
      [student_id, slot_id, queue_number, 'scheduled']
    );

    // Increment booked_count
    const newCount = slot.booked_count + 1;
    const newStatus = newCount >= slot.capacity ? 'full' : 'available';
    await conn.query(
      'UPDATE time_slots SET booked_count = ?, status = ? WHERE id = ?',
      [newCount, newStatus, slot_id]
    );

    await conn.commit();

    // Fetch full booking details
    const [booking] = await conn.query(
      `SELECT b.*, ts.start_time, ts.end_time, s.test_date, u.full_name, u.student_id as sid
       FROM bookings b
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       JOIN users u ON b.student_id = u.id
       WHERE b.id = ?`,
      [bookResult.insertId]
    );

    return res.status(201).json({ message: 'Booking confirmed!', booking: booking[0] });
  } catch (err) {
    await conn.rollback();
    console.error('BookSlot error:', err);
    return res.status(500).json({ message: 'Server error during booking.' });
  } finally {
    conn.release();
  }
};

// PUT /api/bookings/reschedule/:id
const rescheduleBooking = async (req, res) => {
  const { id } = req.params;
  const { new_slot_id, reason } = req.body;
  const student_id = req.user.id;

  if (!new_slot_id) return res.status(400).json({ message: 'new_slot_id is required.' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Fetch existing booking
    const [bookings] = await conn.query(
      'SELECT * FROM bookings WHERE id = ? AND student_id = ?',
      [id, student_id]
    );
    if (bookings.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Booking not found.' });
    }

    const booking = bookings[0];
    if (!['missed', 'scheduled', 'pending'].includes(booking.status)) {
      await conn.rollback();
      return res.status(400).json({ message: 'Only missed or scheduled bookings can be rescheduled.' });
    }

    // Check new slot availability
    const [newSlots] = await conn.query(
      'SELECT * FROM time_slots WHERE id = ? FOR UPDATE',
      [new_slot_id]
    );
    if (newSlots.length === 0 || newSlots[0].status !== 'available' || newSlots[0].booked_count >= newSlots[0].capacity) {
      await conn.rollback();
      return res.status(409).json({ message: 'New slot is not available.' });
    }

    const newSlot = newSlots[0];
    const old_slot_id = booking.slot_id;

    // Assign new queue number
    const [queueCount] = await conn.query(
      'SELECT COUNT(*) as cnt FROM bookings WHERE slot_id = ?',
      [new_slot_id]
    );
    const new_queue_number = queueCount[0].cnt + 1;

    // Update booking
    await conn.query(
      'UPDATE bookings SET slot_id = ?, queue_number = ?, status = ? WHERE id = ?',
      [new_slot_id, new_queue_number, 'scheduled', id]
    );

    // Log history
    await conn.query(
      'INSERT INTO booking_history (booking_id, old_slot_id, new_slot_id, changed_by, reason) VALUES (?,?,?,?,?)',
      [id, old_slot_id, new_slot_id, student_id, reason || 'Rescheduled by student']
    );

    // Decrement old slot
    await conn.query(
      'UPDATE time_slots SET booked_count = GREATEST(booked_count - 1, 0), status = "available" WHERE id = ?',
      [old_slot_id]
    );

    // Increment new slot
    const newCount = newSlot.booked_count + 1;
    const newStatus = newCount >= newSlot.capacity ? 'full' : 'available';
    await conn.query(
      'UPDATE time_slots SET booked_count = ?, status = ? WHERE id = ?',
      [newCount, newStatus, new_slot_id]
    );

    await conn.commit();
    return res.json({ message: 'Booking rescheduled successfully.' });
  } catch (err) {
    await conn.rollback();
    console.error('Reschedule error:', err);
    return res.status(500).json({ message: 'Server error.' });
  } finally {
    conn.release();
  }
};

// GET /api/bookings/student/:studentId
const getStudentBookings = async (req, res) => {
  const studentId = req.params.studentId === 'me' ? req.user.id : req.params.studentId;

  // Only admins can see other students' bookings
  if (studentId != req.user.id && !['admin', 'superadmin', 'staff'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Access denied.' });
  }

  try {
    const [bookings] = await db.query(
      `SELECT b.*, ts.start_time, ts.end_time, s.test_date, s.description as schedule_desc
       FROM bookings b
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       WHERE b.student_id = ?
       ORDER BY b.booked_at DESC`,
      [studentId]
    );
    return res.json({ bookings });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/bookings/status/:id
const getBookingStatus = async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT b.*, ts.start_time, ts.end_time, s.test_date, u.full_name, u.student_id as sid,
              u.email
       FROM bookings b
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       JOIN users u ON b.student_id = u.id
       WHERE b.id = ?`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Booking not found.' });
    return res.json({ booking: rows[0] });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/bookings/slot/:slotId - for staff/admin
const getSlotBookings = async (req, res) => {
  const { slotId } = req.params;
  try {
    const [bookings] = await db.query(
      `SELECT b.*, u.full_name, u.student_id as sid, u.email,
              ts.start_time, ts.end_time, s.test_date
       FROM bookings b
       JOIN users u ON b.student_id = u.id
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       WHERE b.slot_id = ?
       ORDER BY b.queue_number ASC`,
      [slotId]
    );
    return res.json({ bookings });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/bookings/today - for staff to see today's queue
const getTodayQueue = async (req, res) => {
  try {
    const [bookings] = await db.query(
      `SELECT b.*, u.full_name, u.student_id as sid, u.email,
              ts.start_time, ts.end_time
       FROM bookings b
       JOIN users u ON b.student_id = u.id
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       WHERE s.test_date = CURDATE()
       ORDER BY ts.start_time ASC, b.queue_number ASC`,
      []
    );
    return res.json({ bookings });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/bookings/all - admin sees all bookings
const getAllBookings = async (req, res) => {
  try {
    const { date, status, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    let where = '1=1';
    const params = [];
    if (date) { where += ' AND s.test_date = ?'; params.push(date); }
    if (status) { where += ' AND b.status = ?'; params.push(status); }

    const [bookings] = await db.query(
      `SELECT b.*, u.full_name, u.student_id as sid, u.email,
              ts.start_time, ts.end_time, s.test_date
       FROM bookings b
       JOIN users u ON b.student_id = u.id
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       WHERE ${where}
       ORDER BY s.test_date DESC, ts.start_time ASC, b.queue_number ASC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), parseInt(offset)]
    );

    const [total] = await db.query(
      `SELECT COUNT(*) as cnt FROM bookings b
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       WHERE ${where}`,
      params
    );

    return res.json({ bookings, total: total[0].cnt, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

module.exports = { bookSlot, rescheduleBooking, getStudentBookings, getBookingStatus, getSlotBookings, getTodayQueue, getAllBookings };
