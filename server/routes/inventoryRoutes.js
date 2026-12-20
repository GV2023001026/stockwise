const express = require('express');
const { stockIn, stockOut, getTransactions } = require('../controllers/inventoryController');
const { protect } = require('../middleware/authMiddleware');
const { validate, stockRules, transactionListRules } = require('../middleware/validators');

const router = express.Router();

router.use(protect);

router.post('/stock-in', stockRules, validate, stockIn);
router.post('/stock-out', stockRules, validate, stockOut);
router.get('/transactions', transactionListRules, validate, getTransactions);

module.exports = router;
