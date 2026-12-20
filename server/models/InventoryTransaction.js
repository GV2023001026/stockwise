const mongoose = require('mongoose');

/**
 * One row per stock movement (the "ledger" / audit trail).
 * productName and sku are SNAPSHOTS so history stays readable even if the product is deleted.
 */
const inventoryTransactionSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    productName: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: { values: ['STOCK_IN', 'STOCK_OUT'], message: 'Type must be STOCK_IN or STOCK_OUT' },
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      validate: { validator: Number.isInteger, message: 'Quantity must be a whole number' },
    },
    previousQuantity: { type: Number, required: true, min: 0 },
    updatedQuantity: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true, default: '', maxlength: 200 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

inventoryTransactionSchema.index({ date: -1 });
inventoryTransactionSchema.index({ type: 1, date: -1 });

inventoryTransactionSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('InventoryTransaction', inventoryTransactionSchema);
