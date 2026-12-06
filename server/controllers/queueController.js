// server/controllers/queueController.js
const db = require('../config/db');

// PUT /api/queue/start/:bookingId
const startBooking = async (req, res) => {
  const { bookingId } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM bookings WHERE id = ?', [bookingId]);
    if (rows.length === 0) return res.status(404).json({ message: 'Booking not found.' });

    if (!['scheduled', 'pending_sample'].includes(rows[0].status)) {
      return res.status(400).json({ message: 'Booking must be waiting or pending sample to start.' });
    }

    await db.query(
      'UPDATE bookings SET status = "in_progress", actual_start = NOW() WHERE id = ?',
      [bookingId]
    );
    return res.json({ message: 'Booking marked as In Progress.' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// PUT /api/queue/complete/:bookingId
const completeBooking = async (req, res) => {
  const { bookingId } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM bookings WHERE id = ?', [bookingId]);
    if (rows.length === 0) return res.status(404).json({ message: 'Booking not found.' });

    if (rows[0].status !== 'in_progress') {
      return res.status(400).json({ message: 'Booking must be "in_progress" to complete.' });
    }

    await db.query(
      'UPDATE bookings SET status = "completed", actual_end = NOW() WHERE id = ?',
      [bookingId]
    );
    return res.json({ message: 'Booking marked as Completed.' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// PUT /api/queue/pending-sample/:bookingId
const pendingSampleBooking = async (req, res) => {
  const { bookingId } = req.params;
  const { notes } = req.body || {};
  try {
    const [rows] = await db.query('SELECT * FROM bookings WHERE id = ?', [bookingId]);
    if (rows.length === 0) return res.status(404).json({ message: 'Booking not found.' });

    if (rows[0].status !== 'in_progress') {
      return res.status(400).json({ message: 'Booking must be "in_progress" to mark as pending sample.' });
    }

    await db.query(
      `UPDATE bookings
       SET status = "pending_sample",
           notes = COALESCE(?, notes)
       WHERE id = ?`,
      [notes || 'Student could not provide sample yet.', bookingId]
    );
    return res.json({ message: 'Booking marked as Pending Sample.' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// PUT /api/queue/missed/:bookingId
const missBooking = async (req, res) => {
  const { bookingId } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM bookings WHERE id = ?', [bookingId]);
    if (rows.length === 0) return res.status(404).json({ message: 'Booking not found.' });

    if (!['scheduled', 'pending'].includes(rows[0].status)) {
      return res.status(400).json({ message: 'Only scheduled/pending bookings can be marked as missed.' });
    }

    await db.query(
      'UPDATE bookings SET status = "missed" WHERE id = ?',
      [bookingId]
    );
    return res.json({ message: 'Booking marked as Missed.' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/queue/stats - queue stats for staff dashboard
const getQueueStats = async (req, res) => {
  try {
    const [stats] = await db.query(
      `SELECT 
        COUNT(CASE WHEN b.status = 'scheduled' THEN 1 END) as waiting,
        COUNT(CASE WHEN b.status = 'in_progress' THEN 1 END) as in_progress,
        COUNT(CASE WHEN b.status = 'pending_sample' THEN 1 END) as pending_sample,
        COUNT(CASE WHEN b.status = 'completed' THEN 1 END) as completed,
        COUNT(CASE WHEN b.status = 'missed' THEN 1 END) as missed,
        COUNT(*) as total
       FROM bookings b
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       WHERE s.test_date = CURDATE()`
    );

    // Average service time for completed today
    const [avgTime] = await db.query(
      `SELECT AVG(TIMESTAMPDIFF(MINUTE, actual_start, actual_end)) as avg_service_minutes
       FROM bookings b
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       WHERE b.status = 'completed' AND s.test_date = CURDATE()
       AND actual_start IS NOT NULL AND actual_end IS NOT NULL`
    );

    return res.json({
      stats: stats[0],
      avg_service_minutes: avgTime[0].avg_service_minutes || 0,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

module.exports = { startBooking, completeBooking, pendingSampleBooking, missBooking, getQueueStats };
