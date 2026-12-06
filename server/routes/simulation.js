// server/routes/simulation.js
const express = require('express');
const router = express.Router();
const { auth, authorize } = require('../middleware/auth');
const { runSim, getResults, getLatestComparison } = require('../controllers/simulationController');

router.post('/run', auth, authorize('admin', 'superadmin'), runSim);
router.get('/results', auth, authorize('admin', 'superadmin', 'staff'), getResults);
router.get('/latest', auth, authorize('admin', 'superadmin', 'staff'), getLatestComparison);

module.exports = router;
