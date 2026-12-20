/**
 * Single source of truth for stock-status rules.
 *
 *   OUT_OF_STOCK : quantity === 0
 *   LOW_STOCK    : 0 < quantity <= minimumStock
 *   IN_STOCK     : quantity > minimumStock
 *
 * Status is COMPUTED, never stored, so it can never be out of sync with quantity.
 */
const STATUS = Object.freeze({
  IN_STOCK: 'IN_STOCK',
  LOW_STOCK: 'LOW_STOCK',
  OUT_OF_STOCK: 'OUT_OF_STOCK',
});

const getStatus = (quantity, minimumStock) => {
  if (quantity === 0) return STATUS.OUT_OF_STOCK;
  if (quantity <= minimumStock) return STATUS.LOW_STOCK;
  return STATUS.IN_STOCK;
};

/** Restock up to twice the minimum threshold (at least 1 unit when action is needed). */
const getSuggestedReorderQty = (quantity, minimumStock) => {
  if (getStatus(quantity, minimumStock) === STATUS.IN_STOCK) return 0;
  return Math.max(minimumStock * 2 - quantity, 1);
};

// MongoDB query fragments (use $expr because we compare two fields of the same document)
const lowStockCondition = {
  $and: [{ $gt: ['$quantity', 0] }, { $lte: ['$quantity', '$minimumStock'] }],
};

const statusFilter = (status) => {
  switch (status) {
    case STATUS.OUT_OF_STOCK:
      return { quantity: 0 };
    case STATUS.LOW_STOCK:
      return { $expr: lowStockCondition };
    case STATUS.IN_STOCK:
      return { $expr: { $gt: ['$quantity', '$minimumStock'] } };
    default:
      return {};
  }
};

/** Products that need attention: low stock OR out of stock (quantity <= minimumStock). */
const needsRestockFilter = { $expr: { $lte: ['$quantity', '$minimumStock'] } };

module.exports = {
  STATUS,
  getStatus,
  getSuggestedReorderQty,
  lowStockCondition,
  statusFilter,
  needsRestockFilter,
};
