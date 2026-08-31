const express = require('express');
const router = express.Router();
const { getDashboardData, getAnalytics } = require('../controllers/dashboardController');

// Mounted at /api -> exposes GET /api/dashboard and GET /api/analytics
router.get('/dashboard', getDashboardData);
router.get('/analytics', getAnalytics);

module.exports = router;
