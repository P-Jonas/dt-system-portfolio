// server/controllers/authController.js
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { generateUniqueTicket } = require('../utils/ticketGenerator');

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email || null,
      role: user.role,
      full_name: user.full_name,
      ticket_number: user.ticket_number || null,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

// POST /api/auth/register (students only)
const register = async (req, res) => {
  const { student_id, full_name, year_level, course } = req.body;

  if (!student_id || !full_name || !year_level || !course) {
    return res.status(400).json({
      message: 'Student ID, full name, year level, and course are required.',
    });
  }

  if (!/^CA\d{9}$/.test(student_id)) {
    return res.status(400).json({
      message: 'Student ID must be CA followed by 9 digits. Example: CA000000001',
    });
  }

  try {
    const [existing] = await db.query(
      'SELECT id FROM users WHERE student_id = ?',
      [student_id]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        message: 'This Student ID is already registered.',
      });
    }

    const ticketNumber = await generateUniqueTicket();

    const [result] = await db.query(
      `INSERT INTO users
       (student_id, full_name, year_level, course, ticket_number, role, email, password)
       VALUES (?, ?, ?, ?, ?, 'student', NULL, NULL)`,
      [student_id, full_name, year_level, course, ticketNumber]
    );

    const newUser = {
      id: result.insertId,
      student_id,
      full_name,
      year_level,
      course,
      role: 'student',
      ticket_number: ticketNumber,
    };
    const token = generateToken(newUser);

    return res.status(201).json({
      message: 'Registration successful.',
      token,
      ticket_number: ticketNumber,
      user: newUser,
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ message: 'Server error during registration.' });
  }
};

// POST /api/auth/track (students only)
const trackLogin = async (req, res) => {
  const { ticket_number, student_id, year_level, course } = req.body;

  try {
    let rows;

    if (ticket_number) {
      [rows] = await db.query(
        `SELECT * FROM users
         WHERE ticket_number = ? AND role = 'student' AND is_active = 1`,
        [ticket_number.toUpperCase().trim()]
      );
    } else if (student_id && year_level && course) {
      [rows] = await db.query(
        `SELECT * FROM users
         WHERE student_id = ? AND year_level = ? AND course = ?
         AND role = 'student' AND is_active = 1`,
        [student_id.toUpperCase().trim(), year_level, course]
      );
    } else {
      return res.status(400).json({
        message: 'Provide either a ticket number, or Student ID + Year Level + Course.',
      });
    }

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        message: 'No matching student record found. Please check your details.',
      });
    }

    const user = rows[0];
    const token = generateToken(user);

    return res.json({
      message: 'Access granted.',
      token,
      user: {
        id: user.id,
        student_id: user.student_id,
        full_name: user.full_name,
        year_level: user.year_level,
        course: user.course,
        role: user.role,
        ticket_number: user.ticket_number,
      },
    });
  } catch (err) {
    console.error('Track login error:', err);
    return res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  try {
    const [rows] = await db.query('SELECT * FROM users WHERE email = ? AND is_active = 1', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = generateToken(user);

    return res.json({
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        student_id: user.student_id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Server error during login.' });
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, student_id, full_name, email, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'User not found.' });
    return res.json({ user: rows[0] });
  } catch (err) {
    return res.status(500).json({ message: 'Server error.' });
  }
};

module.exports = { register, login, getMe, trackLogin };
