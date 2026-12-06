// server/middleware/validators.js
const { body, validationResult } = require('express-validator');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }
  next();
};

const STUDENT_ID_REGEX = /^CA\d{9}$/;

const validateLogin = [
  body('email').trim().isEmail().withMessage('Please enter a valid email address.').normalizeEmail(),
  body('password').trim().isLength({ min: 6, max: 72 }).withMessage('Password must be 6-72 characters.'),
  handleValidationErrors,
];

const validateRegister = [
  body('full_name')
    .trim()
    .isLength({ min: 2, max: 150 })
    .withMessage('Name must be 2-150 characters.')
    .matches(/^[a-zA-Z\s,.\-ñÑ]+$/)
    .withMessage('Name must contain letters only.'),
  body('email').trim().isEmail().withMessage('Please enter a valid email.').normalizeEmail(),
  body('student_id')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .toUpperCase()
    .matches(STUDENT_ID_REGEX)
    .withMessage('Student ID must be CA + 9 digits. Example: CA000000001'),
  body('password').trim().isLength({ min: 6, max: 72 }).withMessage('Password must be 6-72 characters.'),
  handleValidationErrors,
];

const validateBooking = [
  body('slot_id').isInt({ min: 1 }).withMessage('Invalid slot selected.'),
  handleValidationErrors,
];

const validateSchedule = [
  body('test_date')
    .isDate()
    .withMessage('Invalid date format.')
    .custom((value) => {
      const date = new Date(value);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (date < today) throw new Error('Test date cannot be in the past.');
      return true;
    }),
  body('slots').isArray({ min: 1 }).withMessage('At least one time slot is required.'),
  body('slots.*.start_time').matches(/^\d{2}:\d{2}$/).withMessage('Invalid start time format.'),
  body('slots.*.end_time').matches(/^\d{2}:\d{2}$/).withMessage('Invalid end time format.'),
  body('slots.*.capacity').isInt({ min: 1, max: 200 }).withMessage('Capacity must be 1-200.'),
  handleValidationErrors,
];

module.exports = { validateLogin, validateRegister, validateBooking, validateSchedule, STUDENT_ID_REGEX };
