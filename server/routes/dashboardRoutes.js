const express = require('express');
const {
  getStats,
  getCategoryDistribution,
  getLowStock,
  getRecentActivity,
  getMostUpdated,
  getMovementTrend,
} = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/stats', getStats);
router.get('/category-distribution', getCategoryDistribution);
router.get('/low-stock', getLowStock);
router.get('/recent-activity', getRecentActivity);
router.get('/most-updated', getMostUpdated);
router.get('/movement-trend', getMovementTrend);

module.exports = router;
