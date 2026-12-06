// server/routes/slots.js
const express = require('express');
const router = express.Router();
const { auth, authorize } = require('../middleware/auth');
const { validateSchedule } = require('../middleware/validators');
const {
  getAllSlots, getSlotsByDate, createSchedule, updateSlot, deleteSchedule, getAllSchedulesAdmin
} = require('../controllers/slotsController');

router.get('/', auth, getAllSlots);
router.get('/admin/all', auth, authorize('admin', 'superadmin'), getAllSchedulesAdmin);
router.get('/:date', auth, getSlotsByDate);
router.post('/create', auth, authorize('admin', 'superadmin'), validateSchedule, createSchedule);
router.put('/:id', auth, authorize('admin', 'superadmin'), updateSlot);
router.delete('/schedule/:id', auth, authorize('admin', 'superadmin'), deleteSchedule);

module.exports = router;
