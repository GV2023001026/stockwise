const { body, param, query, validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');
const { STATUS } = require('../utils/stockStatus');

/** Runs after a rules array: converts validation failures into a 400 ApiError. */
const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  next(new ApiError(400, errors[0].message, errors));
};

// ---------- Auth ----------
const registerRules = [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
  body('email').trim().isEmail().withMessage('Please provide a valid email address'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Please provide a valid email address'),
  body('password').notEmpty().withMessage('Password is required'),
];

const changePasswordRules = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
];

// ---------- Products ----------
const price = (field, label, required) => {
  const chain = body(field);
  if (!required) chain.optional();
  return chain
    .isFloat({ min: 0 })
    .withMessage(`${label} must be a number, 0 or greater`)
    .toFloat();
};

const intField = (field, label, required) => {
  const chain = body(field);
  if (!required) chain.optional();
  return chain
    .isInt({ min: 0 })
    .withMessage(`${label} must be a whole number, 0 or greater`)
    .toInt();
};

const text = (field, label, max, required) => {
  const chain = body(field);
  if (!required) chain.optional();
  return chain
    .trim()
    .notEmpty()
    .withMessage(`${label} is required`)
    .isLength({ max })
    .withMessage(`${label} cannot exceed ${max} characters`);
};

const createProductRules = [
  text('name', 'Product name', 100, true),
  text('sku', 'SKU', 40, true),
  text('category', 'Category', 50, true),
  text('supplier', 'Supplier name', 100, true),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
  price('purchasePrice', 'Purchase price', true),
  price('sellingPrice', 'Selling price', true),
  intField('quantity', 'Quantity', false),
  intField('minimumStock', 'Minimum stock', false),
];

// On update everything is optional. `quantity` is deliberately NOT editable here:
// stock changes must go through the inventory API so every change is recorded.
const updateProductRules = [
  text('name', 'Product name', 100, false),
  text('sku', 'SKU', 40, false),
  text('category', 'Category', 50, false),
  text('supplier', 'Supplier name', 100, false),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
  price('purchasePrice', 'Purchase price', false),
  price('sellingPrice', 'Selling price', false),
  intField('minimumStock', 'Minimum stock', false),
];

const productListRules = [
  query('status')
    .optional({ values: 'falsy' })
    .isIn(Object.values(STATUS))
    .withMessage('Invalid status filter'),
];

// ---------- Shared ----------
const idParam = (label = 'ID') => [param('id').isMongoId().withMessage(`Invalid ${label}`)];

// ---------- Inventory ----------
const stockRules = [
  body('productId').isMongoId().withMessage('A valid product is required'),
  body('quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be a whole number, 1 or greater')
    .toInt(),
  body('note').optional({ values: 'falsy' }).trim().isLength({ max: 200 }).withMessage('Note cannot exceed 200 characters'),
];

const transactionListRules = [
  query('type').optional({ values: 'falsy' }).isIn(['STOCK_IN', 'STOCK_OUT']).withMessage('Invalid type filter'),
  query('productId').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid product ID'),
];

module.exports = {
  validate,
  registerRules,
  loginRules,
  changePasswordRules,
  createProductRules,
  updateProductRules,
  productListRules,
  idParam,
  stockRules,
  transactionListRules,
};
