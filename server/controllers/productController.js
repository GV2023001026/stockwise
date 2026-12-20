const Product = require('../models/Product');
const InventoryTransaction = require('../models/InventoryTransaction');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, getPagination, buildPagination } = require('../utils/response');
const { statusFilter } = require('../utils/stockStatus');
const { withTransaction, sessionOpts } = require('../utils/transactions');

// Fields a client is allowed to set (whitelist -> prevents mass-assignment of other fields)
const EDITABLE_FIELDS = [
  'name',
  'sku',
  'category',
  'description',
  'purchasePrice',
  'sellingPrice',
  'minimumStock',
  'supplier',
];

// Query-string sort keys -> real database fields
const SORT_FIELDS = {
  name: 'name',
  price: 'sellingPrice',
  quantity: 'quantity',
  createdAt: 'createdAt',
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const pick = (obj, keys) =>
  keys.reduce((acc, key) => (obj[key] !== undefined ? { ...acc, [key]: obj[key] } : acc), {});

// GET /api/products?search=&category=&status=&sortBy=&order=&page=&limit=
const getProducts = asyncHandler(async (req, res) => {
  const { search, category, status, sortBy = 'createdAt', order = 'desc' } = req.query;
  const { page, limit, skip } = getPagination(req.query);

  const filter = { ...statusFilter(status) };
  if (category) filter.category = category;
  if (search) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: regex }, { sku: regex }];
  }

  const sortField = SORT_FIELDS[sortBy] || 'createdAt';
  const sortDir = order === 'asc' ? 1 : -1;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort({ [sortField]: sortDir, _id: 1 }) // _id tie-breaker keeps pagination stable
      .collation({ locale: 'en' }) // case-insensitive name sorting
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  sendSuccess(res, { products, pagination: buildPagination({ page, limit, total }) });
});

// GET /api/products/categories
const getCategories = asyncHandler(async (req, res) => {
  const categories = await Product.distinct('category');
  categories.sort((a, b) => a.localeCompare(b));
  sendSuccess(res, { categories });
});

// GET /api/products/:id
const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  sendSuccess(res, { product });
});

// POST /api/products
const createProduct = asyncHandler(async (req, res) => {
  const data = pick(req.body, EDITABLE_FIELDS);
  const quantity = req.body.quantity || 0;

  // Product + its "initial stock" ledger entry are saved together (all-or-nothing).
  const product = await withTransaction(async (session) => {
    const opts = sessionOpts(session);
    const [created] = await Product.create([{ ...data, quantity }], opts);

    if (quantity > 0) {
      await InventoryTransaction.create(
        [
          {
            product: created._id,
            productName: created.name,
            sku: created.sku,
            type: 'STOCK_IN',
            quantity,
            previousQuantity: 0,
            updatedQuantity: quantity,
            note: 'Initial stock',
            user: req.user._id,
          },
        ],
        opts
      );
    }
    return created;
  });

  sendSuccess(res, { product }, 'Product created successfully', 201);
});

// PUT /api/products/:id   (quantity is NOT editable here - use the inventory API)
const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  product.set(pick(req.body, EDITABLE_FIELDS));
  await product.save(); // runs schema validators; duplicate SKU -> 11000 -> 409

  sendSuccess(res, { product }, 'Product updated successfully');
});

// DELETE /api/products/:id
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  // Transaction history is kept on purpose (it stores a product name/SKU snapshot).
  sendSuccess(res, null, 'Product deleted successfully');
});

module.exports = {
  getProducts,
  getCategories,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
