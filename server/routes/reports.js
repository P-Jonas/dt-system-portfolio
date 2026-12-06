// server/routes/reports.js
const express = require('express');
const router = express.Router();
const { auth, authorize } = require('../middleware/auth');
const { getReports, generateReport, getAnalytics } = require('../controllers/reportsController');

router.get('/', auth, authorize('admin', 'superadmin'), getReports);
router.post('/generate', auth, authorize('admin', 'superadmin'), generateReport);
router.get('/analytics', auth, authorize('admin', 'superadmin', 'staff'), getAnalytics);

module.exports = router;
