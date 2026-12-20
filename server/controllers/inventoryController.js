const Product = require('../models/Product');
const InventoryTransaction = require('../models/InventoryTransaction');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, getPagination, buildPagination } = require('../utils/response');
const { withTransaction, sessionOpts } = require('../utils/transactions');

/**
 * Shared implementation for stock-in and stock-out.
 *
 * Safety design:
 *  1. The quantity change is ONE atomic update: findOneAndUpdate with $inc.
 *     For STOCK_OUT the filter also requires quantity >= requested, so two simultaneous
 *     requests can never push stock below zero (no read-modify-write race).
 *  2. The product update and the ledger entry are wrapped in a transaction (when supported)
 *     so you can never get a changed quantity without a matching history record.
 */
const moveStock = (type) =>
  asyncHandler(async (req, res) => {
    const { productId, quantity, note = '' } = req.body;
    const delta = type === 'STOCK_IN' ? quantity : -quantity;

    const result = await withTransaction(async (session) => {
      const opts = sessionOpts(session);

      const filter = { _id: productId };
      if (type === 'STOCK_OUT') filter.quantity = { $gte: quantity };

      const product = await Product.findOneAndUpdate(
        filter,
        { $inc: { quantity: delta } },
        { new: true, ...opts }
      );

      if (!product) {
        // The update matched nothing: either the product doesn't exist or stock is too low.
        const existing = await Product.findById(productId, null, opts);
        if (!existing) throw new ApiError(404, 'Product not found');
        throw new ApiError(
          400,
          `Insufficient stock for "${existing.name}". Available: ${existing.quantity}, requested: ${quantity}`
        );
      }

      const [transaction] = await InventoryTransaction.create(
        [
          {
            product: product._id,
            productName: product.name,
            sku: product.sku,
            type,
            quantity,
            previousQuantity: product.quantity - delta,
            updatedQuantity: product.quantity,
            note,
            user: req.user._id,
          },
        ],
        opts
      );

      return { product, transaction };
    });

    const verb = type === 'STOCK_IN' ? 'added to' : 'removed from';
    sendSuccess(res, result, `${quantity} unit(s) ${verb} stock`, 201);
  });

const stockIn = moveStock('STOCK_IN');
const stockOut = moveStock('STOCK_OUT');

// GET /api/inventory/transactions?type=&productId=&page=&limit=
const getTransactions = asyncHandler(async (req, res) => {
  const { type, productId } = req.query;
  const { page, limit, skip } = getPagination(req.query);

  const filter = {};
  if (type) filter.type = type;
  if (productId) filter.product = productId;

  const [transactions, total] = await Promise.all([
    InventoryTransaction.find(filter)
      .sort({ date: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user', 'name'),
    InventoryTransaction.countDocuments(filter),
  ]);

  sendSuccess(res, { transactions, pagination: buildPagination({ page, limit, total }) });
});

module.exports = { stockIn, stockOut, getTransactions };
