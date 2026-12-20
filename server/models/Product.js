const mongoose = require('mongoose');
const { getStatus, getSuggestedReorderQty } = require('../utils/stockStatus');

const isInteger = {
  validator: Number.isInteger,
  message: '{PATH} must be a whole number',
};

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [100, 'Product name cannot exceed 100 characters'],
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true, // creates a unique index -> duplicate SKUs rejected by MongoDB
      uppercase: true,
      trim: true,
      maxlength: [40, 'SKU cannot exceed 40 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: [50, 'Category cannot exceed 50 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    purchasePrice: {
      type: Number,
      required: [true, 'Purchase price is required'],
      min: [0, 'Purchase price cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      default: 0,
      min: [0, 'Quantity cannot be negative'],
      validate: isInteger,
    },
    minimumStock: {
      type: Number,
      required: [true, 'Minimum stock is required'],
      default: 5,
      min: [0, 'Minimum stock cannot be negative'],
      validate: isInteger,
    },
    supplier: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
      maxlength: [100, 'Supplier name cannot exceed 100 characters'],
    },
  },
  {
    timestamps: true, // createdAt = "created date" from the spec
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes: speed up the filters/sorts used by the product list.
productSchema.index({ name: 1 });
productSchema.index({ category: 1 });
productSchema.index({ quantity: 1 });

// Computed (not stored) fields.
productSchema.virtual('stockStatus').get(function () {
  return getStatus(this.quantity, this.minimumStock);
});
productSchema.virtual('suggestedReorderQty').get(function () {
  return getSuggestedReorderQty(this.quantity, this.minimumStock);
});

productSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.__v;
    delete ret.id; // keep API output on `_id` only
    return ret;
  },
});

module.exports = mongoose.model('Product', productSchema);
