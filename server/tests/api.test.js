/**
 * Integration tests (Jest + Supertest) against a real MongoDB.
 *
 * By default an in-memory MongoDB REPLICA SET is started (mongodb-memory-server), so
 * transactions are exercised. The first run downloads a mongod binary (needs internet).
 *
 * Or point the tests at your own database (use a THROWAWAY database - collections are wiped!):
 *   TEST_MONGO_URI="mongodb+srv://.../stockwise_test" npm test
 */
process.env.JWT_SECRET = 'test-secret-do-not-use-in-production';
process.env.NODE_ENV = 'test';

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

const app = require('../app');
const connectDB = require('../config/db');
const User = require('../models/User');
const Product = require('../models/Product');
const InventoryTransaction = require('../models/InventoryTransaction');

let replSet;
let token;
let otherToken;

const sampleProduct = (overrides = {}) => ({
  name: 'Test Widget',
  sku: 'tst-001',
  category: 'Testing',
  description: 'A product used in tests',
  purchasePrice: 100,
  sellingPrice: 150,
  quantity: 10,
  minimumStock: 5,
  supplier: 'Test Supplier',
  ...overrides,
});

const auth = (t = token) => ({ Authorization: `Bearer ${t}` });

const createProduct = (overrides) =>
  request(app).post('/api/products').set(auth()).send(sampleProduct(overrides));

beforeAll(async () => {
  let uri = process.env.TEST_MONGO_URI;
  if (!uri) {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    uri = replSet.getUri();
  }
  await connectDB(uri);
  await Promise.all([User.init(), Product.init(), InventoryTransaction.init()]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Product.deleteMany({}),
    InventoryTransaction.deleteMany({}),
  ]);
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email: 'test@example.com', password: 'secret123' });
  token = res.body.data.token;
});

describe('Authentication', () => {
  test('registers a new user and returns a token (password never exposed)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'New User', email: 'new@example.com', password: 'secret123' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe('new@example.com');
    expect(res.body.data.user.password).toBeUndefined();

    // stored password must be a bcrypt hash, not plain text
    const stored = await User.findOne({ email: 'new@example.com' }).select('+password');
    expect(stored.password).not.toBe('secret123');
    expect(stored.password.startsWith('$2')).toBe(true);
  });

  test('rejects duplicate email with 409', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Again', email: 'test@example.com', password: 'secret123' });
    expect(res.status).toBe(409);
  });

  test('rejects invalid registration input with 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
  });

  test('logs in with valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'secret123' });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  test('rejects wrong password and unknown email with 401', async () => {
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'wrongpass' });
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'secret123' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  test('GET /me works with a token and fails without / with a bad token', async () => {
    const ok = await request(app).get('/api/auth/me').set(auth());
    expect(ok.status).toBe(200);
    expect(ok.body.data.user.email).toBe('test@example.com');

    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(auth('garbage.token.here'))).status).toBe(401);
  });
});

describe('Unauthorized access', () => {
  test.each([
    ['get', '/api/products'],
    ['post', '/api/products'],
    ['post', '/api/inventory/stock-in'],
    ['get', '/api/inventory/transactions'],
    ['get', '/api/dashboard/stats'],
    ['get', '/api/dashboard/low-stock'],
  ])('%s %s returns 401 without a token', async (method, url) => {
    const res = await request(app)[method](url);
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

describe('Products', () => {
  test('creates a product (SKU upper-cased) and logs initial stock', async () => {
    const res = await createProduct();
    expect(res.status).toBe(201);
    expect(res.body.data.product.sku).toBe('TST-001');
    expect(res.body.data.product.stockStatus).toBe('IN_STOCK');

    const txns = await InventoryTransaction.find({});
    expect(txns).toHaveLength(1);
    expect(txns[0]).toMatchObject({ type: 'STOCK_IN', quantity: 10, previousQuantity: 0, updatedQuantity: 10 });
  });

  test('rejects duplicate SKU with 409', async () => {
    await createProduct();
    const res = await createProduct({ name: 'Another' });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already exists/i);
  });

  test('rejects negative price / quantity and missing fields with 400', async () => {
    const neg = await createProduct({ purchasePrice: -5 });
    expect(neg.status).toBe(400);

    const negQty = await createProduct({ sku: 'NEG-QTY', quantity: -1 });
    expect(negQty.status).toBe(400);

    const missing = await request(app).post('/api/products').set(auth()).send({ name: 'Only name' });
    expect(missing.status).toBe(400);
  });

  test('lists products with pagination, search, category, status filters and sorting', async () => {
    await createProduct({ name: 'Alpha Cable', sku: 'A-1', category: 'Cables', quantity: 20, sellingPrice: 300 });
    await createProduct({ name: 'Beta Mouse', sku: 'B-1', category: 'Mice', quantity: 3, minimumStock: 5, sellingPrice: 100 });
    await createProduct({ name: 'Gamma Pad', sku: 'G-1', category: 'Mice', quantity: 0, sellingPrice: 200 });

    const all = await request(app).get('/api/products').set(auth());
    expect(all.body.data.pagination.total).toBe(3);

    const search = await request(app).get('/api/products?search=mouse').set(auth());
    expect(search.body.data.products.map((p) => p.sku)).toEqual(['B-1']);

    const cat = await request(app).get('/api/products?category=Mice').set(auth());
    expect(cat.body.data.products).toHaveLength(2);

    const low = await request(app).get('/api/products?status=LOW_STOCK').set(auth());
    expect(low.body.data.products.map((p) => p.sku)).toEqual(['B-1']);

    const out = await request(app).get('/api/products?status=OUT_OF_STOCK').set(auth());
    expect(out.body.data.products.map((p) => p.sku)).toEqual(['G-1']);

    const inStock = await request(app).get('/api/products?status=IN_STOCK').set(auth());
    expect(inStock.body.data.products.map((p) => p.sku)).toEqual(['A-1']);

    const byPrice = await request(app).get('/api/products?sortBy=price&order=asc').set(auth());
    expect(byPrice.body.data.products.map((p) => p.sku)).toEqual(['B-1', 'G-1', 'A-1']);

    const page = await request(app).get('/api/products?limit=2&page=2&sortBy=name&order=asc').set(auth());
    expect(page.body.data.products).toHaveLength(1);
    expect(page.body.data.pagination.pages).toBe(2);

    const badStatus = await request(app).get('/api/products?status=BROKEN').set(auth());
    expect(badStatus.status).toBe(400);
  });

  test('gets, updates and deletes a product', async () => {
    const created = await createProduct();
    const id = created.body.data.product._id;

    const got = await request(app).get(`/api/products/${id}`).set(auth());
    expect(got.status).toBe(200);

    const updated = await request(app)
      .put(`/api/products/${id}`)
      .set(auth())
      .send({ name: 'Renamed Widget', sellingPrice: 199, quantity: 9999 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.product.name).toBe('Renamed Widget');
    expect(updated.body.data.product.sellingPrice).toBe(199);
    expect(updated.body.data.product.quantity).toBe(10); // quantity is NOT editable via PUT

    const deleted = await request(app).delete(`/api/products/${id}`).set(auth());
    expect(deleted.status).toBe(200);

    const after = await request(app).get(`/api/products/${id}`).set(auth());
    expect(after.status).toBe(404);
  });

  test('updating to an existing SKU returns 409', async () => {
    await createProduct({ sku: 'ONE' });
    const second = await createProduct({ sku: 'TWO' });
    const res = await request(app)
      .put(`/api/products/${second.body.data.product._id}`)
      .set(auth())
      .send({ sku: 'one' });
    expect(res.status).toBe(409);
  });

  test('handles invalid and missing product IDs', async () => {
    const invalid = await request(app).get('/api/products/not-an-id').set(auth());
    expect(invalid.status).toBe(400);

    const missing = await request(app)
      .get(`/api/products/${new mongoose.Types.ObjectId()}`)
      .set(auth());
    expect(missing.status).toBe(404);

    const delMissing = await request(app)
      .delete(`/api/products/${new mongoose.Types.ObjectId()}`)
      .set(auth());
    expect(delMissing.status).toBe(404);
  });
});

describe('Inventory', () => {
  let productId;
  beforeEach(async () => {
    const res = await createProduct({ quantity: 10, minimumStock: 5 });
    productId = res.body.data.product._id;
  });

  test('stock-in increases quantity and records a transaction', async () => {
    const res = await request(app)
      .post('/api/inventory/stock-in')
      .set(auth())
      .send({ productId, quantity: 15, note: 'Supplier delivery' });

    expect(res.status).toBe(201);
    expect(res.body.data.product.quantity).toBe(25);
    expect(res.body.data.transaction).toMatchObject({
      type: 'STOCK_IN',
      quantity: 15,
      previousQuantity: 10,
      updatedQuantity: 25,
      note: 'Supplier delivery',
    });
  });

  test('stock-out decreases quantity and records a transaction', async () => {
    const res = await request(app)
      .post('/api/inventory/stock-out')
      .set(auth())
      .send({ productId, quantity: 4 });

    expect(res.status).toBe(201);
    expect(res.body.data.product.quantity).toBe(6);
    expect(res.body.data.transaction).toMatchObject({ type: 'STOCK_OUT', previousQuantity: 10, updatedQuantity: 6 });
  });

  test('stock-out beyond available stock fails with 400 and changes nothing', async () => {
    const res = await request(app)
      .post('/api/inventory/stock-out')
      .set(auth())
      .send({ productId, quantity: 11 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/insufficient stock/i);

    const product = await Product.findById(productId);
    expect(product.quantity).toBe(10);
    expect(await InventoryTransaction.countDocuments({ type: 'STOCK_OUT' })).toBe(0);
  });

  test('concurrent stock-outs can never make stock negative', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app).post('/api/inventory/stock-out').set(auth()).send({ productId, quantity: 4 })
      )
    );
    const succeeded = results.filter((r) => r.status === 201).length;
    const failed = results.filter((r) => r.status === 400).length;

    expect(succeeded).toBe(2); // 10 units / 4 per request = 2 requests fit
    expect(failed).toBe(3);
    const product = await Product.findById(productId);
    expect(product.quantity).toBe(2);
  });

  test('validates quantity and product ID; unknown product returns 404', async () => {
    const zero = await request(app).post('/api/inventory/stock-in').set(auth()).send({ productId, quantity: 0 });
    expect(zero.status).toBe(400);

    const decimal = await request(app).post('/api/inventory/stock-in').set(auth()).send({ productId, quantity: 1.5 });
    expect(decimal.status).toBe(400);

    const badId = await request(app).post('/api/inventory/stock-in').set(auth()).send({ productId: 'abc', quantity: 1 });
    expect(badId.status).toBe(400);

    const unknown = await request(app)
      .post('/api/inventory/stock-in')
      .set(auth())
      .send({ productId: new mongoose.Types.ObjectId(), quantity: 1 });
    expect(unknown.status).toBe(404);
  });

  test('transaction history is paginated, filterable, and survives product deletion', async () => {
    await request(app).post('/api/inventory/stock-in').set(auth()).send({ productId, quantity: 5 });
    await request(app).post('/api/inventory/stock-out').set(auth()).send({ productId, quantity: 2 });

    const all = await request(app).get('/api/inventory/transactions').set(auth());
    expect(all.body.data.pagination.total).toBe(3); // initial stock + in + out
    expect(all.body.data.transactions[0].type).toBe('STOCK_OUT'); // newest first
    expect(all.body.data.transactions[0].user.name).toBe('Test User');

    const outOnly = await request(app).get('/api/inventory/transactions?type=STOCK_OUT').set(auth());
    expect(outOnly.body.data.transactions).toHaveLength(1);

    await request(app).delete(`/api/products/${productId}`).set(auth());
    const afterDelete = await request(app).get('/api/inventory/transactions').set(auth());
    expect(afterDelete.body.data.transactions[0].productName).toBe('Test Widget');
  });
});

describe('Low stock and dashboard', () => {
  beforeEach(async () => {
    await createProduct({ sku: 'OK-1', name: 'Healthy', quantity: 50, minimumStock: 10, purchasePrice: 10 });
    await createProduct({ sku: 'LOW-1', name: 'Low Exactly At Min', quantity: 5, minimumStock: 5, purchasePrice: 20 });
    await createProduct({ sku: 'LOW-2', name: 'Low Below Min', quantity: 2, minimumStock: 8, purchasePrice: 30 });
    await createProduct({ sku: 'OUT-1', name: 'Gone', quantity: 0, minimumStock: 4, purchasePrice: 40 });
  });

  test('low-stock report includes products at or below minimum, with reorder suggestions', async () => {
    const res = await request(app).get('/api/dashboard/low-stock').set(auth());
    expect(res.status).toBe(200);

    const bySku = Object.fromEntries(res.body.data.products.map((p) => [p.sku, p]));
    expect(Object.keys(bySku).sort()).toEqual(['LOW-1', 'LOW-2', 'OUT-1']);
    expect(bySku['LOW-1'].stockStatus).toBe('LOW_STOCK');
    expect(bySku['LOW-1'].suggestedReorderQty).toBe(5); // 5*2 - 5
    expect(bySku['LOW-2'].suggestedReorderQty).toBe(14); // 8*2 - 2
    expect(bySku['OUT-1'].stockStatus).toBe('OUT_OF_STOCK');
    expect(bySku['OUT-1'].suggestedReorderQty).toBe(8);
    expect(res.body.data.products[0].sku).toBe('OUT-1'); // emptiest first
  });

  test('stats are calculated from real data', async () => {
    const res = await request(app).get('/api/dashboard/stats').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      totalProducts: 4,
      totalStock: 57,
      lowStockCount: 2,
      outOfStockCount: 1,
      inStockCount: 1,
      // 50*10 + 5*20 + 2*30 + 0*40
      inventoryValue: 660,
    });
  });

  test('stats update after a stock movement (product becomes low stock)', async () => {
    const list = await request(app).get('/api/products?search=Healthy').set(auth());
    const id = list.body.data.products[0]._id;
    await request(app).post('/api/inventory/stock-out').set(auth()).send({ productId: id, quantity: 45 });

    const res = await request(app).get('/api/dashboard/stats').set(auth());
    expect(res.body.data.lowStockCount).toBe(3);
    expect(res.body.data.inStockCount).toBe(0);
  });

  test('category distribution, recent activity, most-updated and trend respond correctly', async () => {
    const cat = await request(app).get('/api/dashboard/category-distribution').set(auth());
    expect(cat.body.data.categories[0]).toMatchObject({ category: 'Testing', products: 4, totalQuantity: 57 });

    const activity = await request(app).get('/api/dashboard/recent-activity?limit=2').set(auth());
    expect(activity.body.data.activity).toHaveLength(2);

    const most = await request(app).get('/api/dashboard/most-updated').set(auth());
    expect(most.body.data.products.length).toBeGreaterThan(0);

    const trend = await request(app).get('/api/dashboard/movement-trend?days=7').set(auth());
    expect(trend.body.data.trend).toHaveLength(7);
    const today = trend.body.data.trend[6];
    expect(today.stockIn).toBe(57); // the initial stock of the four seeded products
  });

  test('empty database returns zeros (not errors)', async () => {
    await Product.deleteMany({});
    const res = await request(app).get('/api/dashboard/stats').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.data.totalProducts).toBe(0);
    expect(res.body.data.inventoryValue).toBe(0);
  });
});

describe('General API behaviour', () => {
  test('unknown route returns 404 JSON', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('malformed JSON body returns 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
  });

  test('change password requires the current password', async () => {
    const bad = await request(app)
      .put('/api/auth/change-password')
      .set(auth())
      .send({ currentPassword: 'wrong', newPassword: 'newsecret1' });
    expect(bad.status).toBe(400);

    const ok = await request(app)
      .put('/api/auth/change-password')
      .set(auth())
      .send({ currentPassword: 'secret123', newPassword: 'newsecret1' });
    expect(ok.status).toBe(200);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'newsecret1' });
    expect(login.status).toBe(200);
  });
});
