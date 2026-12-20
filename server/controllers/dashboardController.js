const Product = require('../models/Product');
const InventoryTransaction = require('../models/InventoryTransaction');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { STATUS, lowStockCondition, needsRestockFilter } = require('../utils/stockStatus');

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// GET /api/dashboard/stats
const getStats = asyncHandler(async (req, res) => {
  // One aggregation computes every number in a single database round-trip.
  const [agg] = await Product.aggregate([
    {
      $group: {
        _id: null,
        totalProducts: { $sum: 1 },
        totalStock: { $sum: '$quantity' },
        inventoryValue: { $sum: { $multiply: ['$quantity', '$purchasePrice'] } },
        potentialRevenue: { $sum: { $multiply: ['$quantity', '$sellingPrice'] } },
        outOfStockCount: { $sum: { $cond: [{ $eq: ['$quantity', 0] }, 1, 0] } },
        lowStockCount: { $sum: { $cond: [lowStockCondition, 1, 0] } },
      },
    },
  ]);

  const totals = agg || {
    totalProducts: 0,
    totalStock: 0,
    inventoryValue: 0,
    potentialRevenue: 0,
    outOfStockCount: 0,
    lowStockCount: 0,
  };
  const inStockCount = totals.totalProducts - totals.lowStockCount - totals.outOfStockCount;

  sendSuccess(res, {
    totalProducts: totals.totalProducts,
    totalStock: totals.totalStock,
    inventoryValue: round2(totals.inventoryValue),
    potentialRevenue: round2(totals.potentialRevenue),
    lowStockCount: totals.lowStockCount,
    outOfStockCount: totals.outOfStockCount,
    inStockCount,
    statusBreakdown: [
      { status: STATUS.IN_STOCK, label: 'In stock', count: inStockCount },
      { status: STATUS.LOW_STOCK, label: 'Low stock', count: totals.lowStockCount },
      { status: STATUS.OUT_OF_STOCK, label: 'Out of stock', count: totals.outOfStockCount },
    ],
  });
});

// GET /api/dashboard/category-distribution
const getCategoryDistribution = asyncHandler(async (req, res) => {
  const rows = await Product.aggregate([
    {
      $group: {
        _id: '$category',
        products: { $sum: 1 },
        totalQuantity: { $sum: '$quantity' },
        inventoryValue: { $sum: { $multiply: ['$quantity', '$purchasePrice'] } },
      },
    },
    { $sort: { inventoryValue: -1, _id: 1 } },
  ]);

  const categories = rows.map((r) => ({
    category: r._id,
    products: r.products,
    totalQuantity: r.totalQuantity,
    inventoryValue: round2(r.inventoryValue),
  }));

  sendSuccess(res, { categories });
});

// GET /api/dashboard/low-stock   (quantity <= minimumStock, i.e. low + out of stock)
const getLowStock = asyncHandler(async (req, res) => {
  const products = await Product.find(needsRestockFilter).sort({ quantity: 1, name: 1 });
  sendSuccess(res, { products, count: products.length });
});

// GET /api/dashboard/recent-activity?limit=10
const getRecentActivity = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
  const activity = await InventoryTransaction.find()
    .sort({ date: -1, _id: -1 })
    .limit(limit)
    .populate('user', 'name');
  sendSuccess(res, { activity });
});

// GET /api/dashboard/most-updated?limit=5
const getMostUpdated = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 5, 1), 20);

  const rows = await InventoryTransaction.aggregate([
    { $sort: { date: 1 } }, // so $last below is the most recent name/sku snapshot
    {
      $group: {
        _id: '$product',
        productName: { $last: '$productName' },
        sku: { $last: '$sku' },
        updates: { $sum: 1 },
        unitsIn: { $sum: { $cond: [{ $eq: ['$type', 'STOCK_IN'] }, '$quantity', 0] } },
        unitsOut: { $sum: { $cond: [{ $eq: ['$type', 'STOCK_OUT'] }, '$quantity', 0] } },
      },
    },
    { $sort: { updates: -1, productName: 1 } },
    { $limit: limit },
  ]);

  const products = rows.map((r) => ({
    productId: r._id,
    productName: r.productName,
    sku: r.sku,
    updates: r.updates,
    unitsIn: r.unitsIn,
    unitsOut: r.unitsOut,
  }));

  sendSuccess(res, { products });
});

// Accept only valid IANA time zone names (e.g. "Asia/Kolkata"); fall back to UTC.
const safeTimeZone = (tz) => {
  if (!tz || typeof tz !== 'string') return 'UTC';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: tz });
    return tz;
  } catch (err) {
    return 'UTC';
  }
};

// GET /api/dashboard/movement-trend?days=14&tz=Asia/Kolkata   (units in/out per day)
// Days are bucketed in the caller's time zone so "today" on the chart matches the user's today.
const getMovementTrend = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 1), 90);
  const timezone = safeTimeZone(req.query.tz);

  const dayKey = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(date); // YYYY-MM-DD
  const DAY_MS = 24 * 60 * 60 * 1000;
  const now = Date.now();

  // Fetch slightly more than needed (days + 1 day); buckets outside the window are ignored below.
  const since = new Date(now - days * DAY_MS);

  const rows = await InventoryTransaction.aggregate([
    { $match: { date: { $gte: since } } },
    {
      $group: {
        _id: {
          day: { $dateToString: { format: '%Y-%m-%d', date: '$date', timezone } },
          type: '$type',
        },
        units: { $sum: '$quantity' },
      },
    },
  ]);

  // Build a continuous, ordered list of days (oldest -> today) so charts have no gaps.
  const map = new Map();
  for (let i = days - 1; i >= 0; i -= 1) {
    const key = dayKey(new Date(now - i * DAY_MS));
    map.set(key, { date: key, stockIn: 0, stockOut: 0 });
  }
  rows.forEach((r) => {
    const entry = map.get(r._id.day);
    if (!entry) return;
    if (r._id.type === 'STOCK_IN') entry.stockIn = r.units;
    else entry.stockOut = r.units;
  });

  sendSuccess(res, { trend: Array.from(map.values()) });
});

module.exports = {
  getStats,
  getCategoryDistribution,
  getLowStock,
  getRecentActivity,
  getMostUpdated,
  getMovementTrend,
};
