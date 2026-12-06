// server/routes/bookings.js
const express = require('express');
const router = express.Router();
const { auth, authorize } = require('../middleware/auth');
const { validateBooking } = require('../middleware/validators');
const {
  bookSlot, rescheduleBooking, getStudentBookings, getBookingStatus,
  getSlotBookings, getTodayQueue, getAllBookings
} = require('../controllers/bookingsController');

router.post('/book', auth, authorize('student'), validateBooking, bookSlot);
router.put('/reschedule/:id', auth, authorize('student'), rescheduleBooking);
router.get('/today', auth, authorize('staff', 'admin', 'superadmin'), getTodayQueue);
router.get('/all', auth, authorize('admin', 'superadmin'), getAllBookings);
router.get('/slot/:slotId', auth, authorize('staff', 'admin', 'superadmin'), getSlotBookings);
router.get('/student/:studentId', auth, getStudentBookings);
router.get('/status/:id', auth, getBookingStatus);

module.exports = router;
