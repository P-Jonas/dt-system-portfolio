// server/controllers/usersController.js
const bcrypt = require('bcryptjs');
const db = require('../config/db');

// GET /api/users - super admin: list all users
const getUsers = async (req, res) => {
  const { role, page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;
  try {
    let where = '1=1';
    const params = [];
    if (role) { where += ' AND role = ?'; params.push(role); }

    const [users] = await db.query(
      `SELECT id, student_id, full_name, email, role, is_active, created_at
       FROM users WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), parseInt(offset)]
    );
    const [total] = await db.query(`SELECT COUNT(*) as cnt FROM users WHERE ${where}`, params);
    return res.json({ users, total: total[0].cnt });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/users/create - super admin creates admin/staff
const createUser = async (req, res) => {
  const { full_name, email, password, role, student_id } = req.body;
  if (!full_name || !email || !password || !role) {
    return res.status(400).json({ message: 'All fields required.' });
  }
  if (!['admin', 'staff', 'student', 'superadmin'].includes(role)) {
    return res.status(400).json({ message: 'Invalid role.' });
  }
  try {
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) return res.status(409).json({ message: 'Email already exists.' });

    const hashed = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (student_id, full_name, email, password, role) VALUES (?,?,?,?,?)',
      [student_id || null, full_name, email, hashed, role]
    );
    return res.status(201).json({ message: 'User created.', id: result.insertId });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// PUT /api/users/:id - update user
const updateUser = async (req, res) => {
  const { id } = req.params;
  const { full_name, email, role, is_active, password } = req.body;
  try {
    let updateFields = [];
    const params = [];
    if (full_name) { updateFields.push('full_name = ?'); params.push(full_name); }
    if (email) { updateFields.push('email = ?'); params.push(email); }
    if (role) { updateFields.push('role = ?'); params.push(role); }
    if (is_active !== undefined) { updateFields.push('is_active = ?'); params.push(is_active ? 1 : 0); }
    if (password) {
      const hashed = await bcrypt.hash(password, 10);
      updateFields.push('password = ?');
      params.push(hashed);
    }
    if (updateFields.length === 0) return res.status(400).json({ message: 'Nothing to update.' });
    params.push(id);
    await db.query(`UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`, params);
    return res.json({ message: 'User updated.' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// DELETE /api/users/:id - deactivate
const deactivateUser = async (req, res) => {
  const { id } = req.params;
  if (parseInt(id) === req.user.id) return res.status(400).json({ message: 'Cannot deactivate yourself.' });
  try {
    await db.query('UPDATE users SET is_active = 0 WHERE id = ?', [id]);
    return res.json({ message: 'User deactivated.' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/users/students - admin list all students
const getStudents = async (req, res) => {
  try {
    const [students] = await db.query(
      `SELECT u.id, u.student_id, u.full_name, u.email, u.is_active, u.created_at,
        COUNT(b.id) as total_bookings,
        COUNT(CASE WHEN b.status = 'completed' THEN 1 END) as completed
       FROM users u
       LEFT JOIN bookings b ON u.id = b.student_id
       WHERE u.role = 'student'
       GROUP BY u.id
       ORDER BY u.full_name ASC`
    );
    return res.json({ students });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

module.exports = { getUsers, createUser, updateUser, deactivateUser, getStudents };
