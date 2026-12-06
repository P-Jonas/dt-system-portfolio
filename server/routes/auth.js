// server/routes/auth.js
const express = require('express');
const router = express.Router();
const { register, login, getMe, trackLogin } = require('../controllers/authController');
const { auth } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { validateLogin } = require('../middleware/validators');

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, validateLogin, login);
router.post('/track', authLimiter, trackLogin);
router.get('/me', auth, getMe);

module.exports = router;
