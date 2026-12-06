// server/routes/users.js
const express = require('express');
const router = express.Router();
const { auth, authorize } = require('../middleware/auth');
const { getUsers, createUser, updateUser, deactivateUser, getStudents } = require('../controllers/usersController');

router.get('/', auth, authorize('superadmin'), getUsers);
router.get('/students', auth, authorize('admin', 'superadmin'), getStudents);
router.post('/create', auth, authorize('superadmin'), createUser);
router.put('/:id', auth, authorize('superadmin'), updateUser);
router.delete('/:id', auth, authorize('superadmin'), deactivateUser);

module.exports = router;
