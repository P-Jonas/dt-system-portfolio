// server/routes/queue.js
const express = require('express');
const router = express.Router();
const { auth, authorize } = require('../middleware/auth');
const { startBooking, completeBooking, pendingSampleBooking, missBooking, getQueueStats } = require('../controllers/queueController');

router.put('/start/:bookingId', auth, authorize('staff', 'admin', 'superadmin'), startBooking);
router.put('/complete/:bookingId', auth, authorize('staff', 'admin', 'superadmin'), completeBooking);
router.put('/pending-sample/:bookingId', auth, authorize('staff', 'admin', 'superadmin'), pendingSampleBooking);
router.put('/missed/:bookingId', auth, authorize('staff', 'admin', 'superadmin'), missBooking);
router.get('/stats', auth, authorize('staff', 'admin', 'superadmin'), getQueueStats);

module.exports = router;
