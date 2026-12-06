// server/controllers/slotsController.js
const db = require('../config/db');

// GET /api/slots - get all active schedules with slots
const getAllSlots = async (req, res) => {
  try {
    const [schedules] = await db.query(
      `SELECT s.*, 
        COUNT(ts.id) as total_slots,
        SUM(CASE WHEN ts.status = 'available' THEN 1 ELSE 0 END) as available_slots
       FROM schedules s
       LEFT JOIN time_slots ts ON s.id = ts.schedule_id
       WHERE s.is_active = 1 AND s.test_date >= CURDATE()
       GROUP BY s.id
       ORDER BY s.test_date ASC`
    );

    for (const schedule of schedules) {
      const [slots] = await db.query(
        'SELECT * FROM time_slots WHERE schedule_id = ? ORDER BY start_time ASC',
        [schedule.id]
      );
      schedule.slots = slots;
    }

    return res.json({ schedules });
  } catch (err) {
    console.error('GetAllSlots error:', err);
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/slots/:date - get slots for a specific date
const getSlotsByDate = async (req, res) => {
  const { date } = req.params;
  try {
    const [schedules] = await db.query(
      'SELECT * FROM schedules WHERE test_date = ? AND is_active = 1',
      [date]
    );

    if (schedules.length === 0) {
      return res.json({ schedule: null, slots: [] });
    }

    const schedule = schedules[0];
    const [slots] = await db.query(
      'SELECT * FROM time_slots WHERE schedule_id = ? ORDER BY start_time ASC',
      [schedule.id]
    );

    return res.json({ schedule, slots });
  } catch (err) {
    console.error('GetSlotsByDate error:', err);
    return res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/slots/create - admin creates a schedule with time slots
const createSchedule = async (req, res) => {
  const { test_date, description, slots } = req.body;

  if (!test_date || !slots || !Array.isArray(slots) || slots.length === 0) {
    return res.status(400).json({ message: 'test_date and slots array are required.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Check if date already exists
    const [existing] = await conn.query('SELECT id FROM schedules WHERE test_date = ?', [test_date]);
    if (existing.length > 0) {
      await conn.rollback();
      return res.status(409).json({ message: 'A schedule for this date already exists.' });
    }

    const [schedResult] = await conn.query(
      'INSERT INTO schedules (test_date, description, created_by) VALUES (?, ?, ?)',
      [test_date, description || null, req.user.id]
    );

    const scheduleId = schedResult.insertId;
    const slotInserts = slots.map((s) => [
      scheduleId,
      s.start_time,
      s.end_time,
      s.capacity || 20,
      0,
      'available',
    ]);

    await conn.query(
      'INSERT INTO time_slots (schedule_id, start_time, end_time, capacity, booked_count, status) VALUES ?',
      [slotInserts]
    );

    await conn.commit();
    return res.status(201).json({ message: 'Schedule created successfully.', schedule_id: scheduleId });
  } catch (err) {
    await conn.rollback();
    console.error('CreateSchedule error:', err);
    return res.status(500).json({ message: 'Server error.' });
  } finally {
    conn.release();
  }
};

// PUT /api/slots/:id - update a slot
const updateSlot = async (req, res) => {
  const { id } = req.params;
  const { capacity, status } = req.body;

  try {
    const [rows] = await db.query('SELECT * FROM time_slots WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Slot not found.' });

    await db.query(
      'UPDATE time_slots SET capacity = COALESCE(?, capacity), status = COALESCE(?, status) WHERE id = ?',
      [capacity || null, status || null, id]
    );

    return res.json({ message: 'Slot updated.' });
  } catch (err) {
    console.error('UpdateSlot error:', err);
    return res.status(500).json({ message: 'Server error.' });
  }
};

// DELETE /api/slots/schedule/:id - deactivate a schedule
const deleteSchedule = async (req, res) => {c
  const { id } = req.params;
  try {
    await db.query('UPDATE schedules SET is_active = 0 WHERE id = ?', [id]);
    return res.json({ message: 'Schedule deactivated.' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/slots/admin/all - admin view all schedules including past
const getAllSchedulesAdmin = async (req, res) => {
  try {
    const [schedules] = await db.query(
      `SELECT s.*, u.full_name as created_by_name,
        COUNT(ts.id) as total_slots,
        SUM(ts.booked_count) as total_bookings,
        SUM(ts.capacity) as total_capacity
       FROM schedules s
       LEFT JOIN time_slots ts ON s.id = ts.schedule_id
       LEFT JOIN users u ON s.created_by = u.id
       GROUP BY s.id
       ORDER BY s.test_date DESC`
    );

    for (const schedule of schedules) {
      const [slots] = await db.query(
        'SELECT * FROM time_slots WHERE schedule_id = ? ORDER BY start_time ASC',
        [schedule.id]
      );
      schedule.slots = slots;
    }

    return res.json({ schedules });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

module.exports = { getAllSlots, getSlotsByDate, createSchedule, updateSlot, deleteSchedule, getAllSchedulesAdmin };
