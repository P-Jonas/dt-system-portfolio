// server/controllers/reportsController.js
const db = require('../config/db');

// GET /api/reports - list all reports
const getReports = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT r.*, u.full_name as generated_by_name
       FROM reports r
       LEFT JOIN users u ON r.generated_by = u.id
       ORDER BY r.generated_at DESC`
    );
    return res.json({ reports: rows });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/reports/generate
const generateReport = async (req, res) => {
  const { report_type, date_from, date_to, title } = req.body;

  try {
    let data = {};

    // Bookings summary
    const [bookingsSummary] = await db.query(
      `SELECT 
        COUNT(*) as total_bookings,
        COUNT(CASE WHEN b.status = 'completed' THEN 1 END) as completed,
        COUNT(CASE WHEN b.status = 'missed' THEN 1 END) as missed,
        COUNT(CASE WHEN b.status = 'scheduled' THEN 1 END) as scheduled,
        COUNT(CASE WHEN b.status = 'in_progress' THEN 1 END) as in_progress,
        COUNT(CASE WHEN b.status = 'pending_sample' THEN 1 END) as pending_sample
       FROM bookings b
       JOIN time_slots ts ON b.slot_id = ts.id
       JOIN schedules s ON ts.schedule_id = s.id
       WHERE s.test_date BETWEEN ? AND ?`,
      [date_from || '2000-01-01', date_to || '2099-12-31']
    );

    // Daily breakdown
    const [dailyBreakdown] = await db.query(
      `SELECT s.test_date,
        COUNT(b.id) as total,
        COUNT(CASE WHEN b.status = 'completed' THEN 1 END) as completed,
        COUNT(CASE WHEN b.status = 'missed' THEN 1 END) as missed,
        COUNT(CASE WHEN b.status = 'pending_sample' THEN 1 END) as pending_sample,
        AVG(TIMESTAMPDIFF(MINUTE, b.actual_start, b.actual_end)) as avg_service_time
       FROM schedules s
       LEFT JOIN time_slots ts ON s.id = ts.schedule_id
       LEFT JOIN bookings b ON ts.id = b.slot_id
       WHERE s.test_date BETWEEN ? AND ?
       GROUP BY s.test_date
       ORDER BY s.test_date ASC`,
      [date_from || '2000-01-01', date_to || '2099-12-31']
    );

    // Slot utilization
    const [slotUtilization] = await db.query(
      `SELECT ts.start_time, ts.end_time, ts.capacity, ts.booked_count,
        (ts.booked_count / ts.capacity * 100) as utilization_pct
       FROM time_slots ts
       JOIN schedules s ON ts.schedule_id = s.id
       WHERE s.test_date BETWEEN ? AND ?
       ORDER BY s.test_date, ts.start_time`,
      [date_from || '2000-01-01', date_to || '2099-12-31']
    );

    data = {
      summary: bookingsSummary[0],
      daily: dailyBreakdown,
      slot_utilization: slotUtilization,
      generated_at: new Date().toISOString(),
      date_from,
      date_to,
    };

    const [result] = await db.query(
      'INSERT INTO reports (report_type, title, generated_by, date_from, date_to, data) VALUES (?, ?, ?, ?, ?, ?)',
      [report_type || 'custom', title || `Report ${new Date().toLocaleDateString()}`, req.user.id, date_from, date_to, JSON.stringify(data)]
    );

    return res.json({ message: 'Report generated.', report_id: result.insertId, data });
  } catch (err) {
    console.error('Report error:', err);
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/reports/analytics - dashboard analytics
const getAnalytics = async (req, res) => {
  try {
    // Overall counts
    const [totals] = await db.query(
      `SELECT
        COUNT(DISTINCT u.id) as total_students,
        COUNT(b.id) as total_bookings,
        COUNT(CASE WHEN b.status = 'completed' THEN 1 END) as completed_bookings,
        COUNT(CASE WHEN b.status = 'missed' THEN 1 END) as missed_bookings,
        COUNT(DISTINCT s.id) as total_schedules
       FROM users u
       LEFT JOIN bookings b ON u.id = b.student_id
       LEFT JOIN time_slots ts ON b.slot_id = ts.id
       LEFT JOIN schedules s ON ts.schedule_id = s.id
       WHERE u.role = 'student'`
    );

    // This month
    const [thisMonth] = await db.query(
      `SELECT COUNT(b.id) as bookings_this_month
       FROM bookings b
       WHERE MONTH(b.booked_at) = MONTH(CURDATE()) AND YEAR(b.booked_at) = YEAR(CURDATE())`
    );

    // Recent 7 days bookings per day
    const [recentDaily] = await db.query(
      `SELECT DATE(b.booked_at) as date, COUNT(*) as count
       FROM bookings b
       WHERE b.booked_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
       GROUP BY DATE(b.booked_at)
       ORDER BY date ASC`
    );

    // Upcoming schedules
    const [upcoming] = await db.query(
      `SELECT s.test_date, COUNT(ts.id) as slots,
        SUM(ts.booked_count) as total_booked,
        SUM(ts.capacity) as total_capacity
       FROM schedules s
       LEFT JOIN time_slots ts ON s.id = ts.schedule_id
       WHERE s.test_date >= CURDATE() AND s.is_active = 1
       GROUP BY s.test_date
       ORDER BY s.test_date ASC
       LIMIT 5`
    );

    // Status distribution
    const [statusDist] = await db.query(
      `SELECT status, COUNT(*) as count FROM bookings GROUP BY status`
    );

    return res.json({
      totals: { ...totals[0], bookings_this_month: thisMonth[0].bookings_this_month },
      recentDaily,
      upcoming,
      statusDistribution: statusDist,
    });
  } catch (err) {
    console.error('Analytics error:', err);
    return res.status(500).json({ message: 'Server error.' });
  }
};

module.exports = { getReports, generateReport, getAnalytics };
