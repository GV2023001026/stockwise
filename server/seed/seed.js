/**
 * Sample-data seeder.   Run:  npm run seed   (from /server)
 *
 * WARNING: deletes all products and inventory transactions, then re-creates demo data.
 * Creates (or reuses) a demo user so you can log in immediately.
 * The demo credentials below are for LOCAL DEMO USE ONLY.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const InventoryTransaction = require('../models/InventoryTransaction');

const DEMO_USER = { name: 'Demo Admin', email: 'demo@stockwise.com', password: 'Demo@123' };

// [name, sku, category, description, purchase, selling, finalQty, minStock, supplier, stockOuts[], restock]
const PRODUCTS = [
  ['Wireless Mouse', 'ELE-MSE-001', 'Electronics', '2.4GHz optical wireless mouse', 350, 599, 42, 10, 'TechSource Pvt Ltd', [8, 5, 6], 20],
  ['Mechanical Keyboard', 'ELE-KBD-002', 'Electronics', 'Blue switch full-size keyboard', 1800, 2799, 6, 8, 'TechSource Pvt Ltd', [10, 7], 0],
  ['USB-C Hub 7-in-1', 'ELE-HUB-003', 'Electronics', 'HDMI, USB 3.0 and card reader hub', 950, 1499, 0, 6, 'Gadget World', [12, 9], 0],
  ['27" Full HD Monitor', 'ELE-MON-004', 'Electronics', 'IPS panel, 75Hz', 8200, 11499, 14, 4, 'Display Hub', [3, 2], 5],
  ['Bluetooth Speaker', 'ELE-SPK-005', 'Electronics', 'Portable waterproof speaker', 1100, 1899, 25, 8, 'Gadget World', [6, 4], 0],
  ['A4 Copier Paper (500 sheets)', 'STA-PAP-001', 'Stationery', '75 GSM white paper ream', 210, 285, 120, 40, 'PaperMart', [30, 25, 20], 60],
  ['Gel Pen Blue (Box of 10)', 'STA-PEN-002', 'Stationery', 'Smooth 0.5mm gel pens', 85, 140, 9, 15, 'PaperMart', [20, 14], 0],
  ['Spiral Notebook A5', 'STA-NTB-003', 'Stationery', '200 pages ruled', 45, 79, 64, 20, 'PaperMart', [15, 10], 0],
  ['Stapler Heavy Duty', 'STA-STP-004', 'Stationery', 'Staples up to 100 sheets', 260, 420, 3, 5, 'OfficeEase', [4, 3], 0],
  ['Ergonomic Office Chair', 'FUR-CHR-001', 'Furniture', 'Mesh back with lumbar support', 4800, 7499, 11, 3, 'Comfort Furnishings', [2, 2], 4],
  ['Standing Desk 140cm', 'FUR-DSK-002', 'Furniture', 'Electric height-adjustable desk', 14500, 19999, 2, 3, 'Comfort Furnishings', [1, 2], 0],
  ['Filing Cabinet 3-Drawer', 'FUR-CAB-003', 'Furniture', 'Steel cabinet with lock', 3900, 5799, 7, 2, 'OfficeEase', [1], 0],
  ['Laptop Sleeve 15"', 'ACC-SLV-001', 'Accessories', 'Water-resistant padded sleeve', 280, 549, 38, 12, 'Gadget World', [10, 6], 0],
  ['HDMI Cable 2m', 'ACC-HDM-002', 'Accessories', 'High-speed 4K HDMI cable', 120, 249, 5, 10, 'TechSource Pvt Ltd', [18, 12], 0],
  ['Webcam 1080p', 'ACC-CAM-003', 'Accessories', 'Autofocus webcam with mic', 1250, 1999, 0, 5, 'Gadget World', [9, 5], 0],
  ['Phone Stand Aluminium', 'ACC-STD-004', 'Accessories', 'Adjustable desk phone stand', 190, 399, 54, 15, 'Gadget World', [7], 0],
  ['Green Tea (Box of 25 bags)', 'GRO-TEA-001', 'Groceries', 'Premium green tea bags', 95, 165, 48, 20, 'Daily Needs Wholesale', [20, 15], 30],
  ['Instant Coffee 200g', 'GRO-COF-002', 'Groceries', 'Freeze-dried instant coffee jar', 310, 449, 16, 15, 'Daily Needs Wholesale', [14, 9], 0],
  ['Mineral Water 1L (Case of 12)', 'GRO-WTR-003', 'Groceries', 'Packaged drinking water', 130, 190, 0, 25, 'Daily Needs Wholesale', [40, 30], 0],
  ['Assorted Biscuits (Pack of 6)', 'GRO-BIS-004', 'Groceries', 'Office pantry biscuit assortment', 150, 230, 33, 12, 'Daily Needs Wholesale', [12, 8], 0],
];

const HOURS = 60 * 60 * 1000;

const run = async () => {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is not set. Copy .env.example to .env first.');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected. Seeding...');

  let user = await User.findOne({ email: DEMO_USER.email });
  if (!user) user = await User.create(DEMO_USER);

  await Promise.all([Product.deleteMany({}), InventoryTransaction.deleteMany({})]);
  await Product.init(); // make sure the unique SKU index exists

  const now = Date.now();
  const transactions = [];
  const products = [];

  PRODUCTS.forEach(([name, sku, category, description, purchasePrice, sellingPrice, finalQty, minimumStock, supplier, outs, restockRaw], idx) => {
    const restock = Math.min(restockRaw, finalQty); // keeps stock non-negative at every step
    const outsTotal = outs.reduce((a, b) => a + b, 0);
    const initial = finalQty - restock + outsTotal;

    const product = new Product({
      name, sku, category, description, purchasePrice, sellingPrice,
      quantity: finalQty, minimumStock, supplier,
    });
    products.push(product);

    // Ledger: initial stock-in, then stock-outs, then (optional) restock. Dates spread over ~14 days.
    const daysAgo = 14 - (idx % 3);
    let cursor = now - daysAgo * 24 * HOURS;
    let qty = 0;
    const push = (type, quantity, note) => {
      const previousQuantity = qty;
      qty += type === 'STOCK_IN' ? quantity : -quantity;
      transactions.push({
        product: product._id, productName: name, sku, type, quantity,
        previousQuantity, updatedQuantity: qty, note, user: user._id, date: new Date(cursor),
      });
      cursor += (6 + ((idx * 7 + quantity) % 30)) * HOURS;
    };

    if (initial > 0) push('STOCK_IN', initial, 'Initial stock');
    outs.forEach((q, i) => push('STOCK_OUT', q, ['Customer order', 'Bulk sale', 'Office use'][i % 3]));
    if (restock > 0) push('STOCK_IN', restock, 'Supplier restock');
  });

  await Product.insertMany(products);
  await InventoryTransaction.insertMany(transactions);

  console.log(`Seeded ${products.length} products and ${transactions.length} transactions.`);
  console.log(`Demo login -> email: ${DEMO_USER.email}  password: ${DEMO_USER.password}`);
  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error('Seeding failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
