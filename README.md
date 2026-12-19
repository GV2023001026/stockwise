# StockWise - Smart Inventory & Stock Management System

A full-stack MERN web application that helps small businesses track products, record stock movements, and get alerted before items run out.

> Built for the Frigga Cloud Software Developer Intern technical assessment.

---

## 1. Project overview

StockWise gives a small business one place to:

- keep a catalogue of products (SKU, prices, supplier, minimum stock level),
- record every **stock-in / stock-out** movement in an audit trail,
- see **low-stock and out-of-stock** products automatically,
- view dashboards and reports built from live MongoDB data.

## 2. Problem statement

Small businesses often struggle to track product quantities, monitor low-stock items, manage inventory movements and identify products that need restocking. StockWise provides a centralized web application to manage inventory efficiently.

## 3. Features

| Area | What it does |
|---|---|
| **Authentication** | Register, login, logout, JWT sessions, bcrypt password hashing, protected routes, change password |
| **Dashboard** | Total products, total stock, inventory value, low-stock and out-of-stock counts, category chart, stock-status donut, recent activity |
| **Products** | Full CRUD, search (name/SKU), filter by category and stock status, sort by name/price/quantity, pagination, delete confirmation |
| **Inventory** | Stock in / stock out, no negative stock, every movement recorded (before/after quantity, user, note), filterable history |
| **Low-stock alerts** | Products at or below minimum, status, suggested reorder quantity, one-click "Restock" |
| **Reports** | Inventory value, category distribution, 14-day movement trend, most frequently updated products, low-stock report, latest movements |
| **UX** | Responsive layout, loading / empty / error states, toast notifications, form validation |

**Stock rules**

| Status | Rule |
|---|---|
| Out of stock | `quantity === 0` |
| Low stock | `0 < quantity <= minimumStock` |
| In stock | `quantity > minimumStock` |
| Suggested reorder | `max(minimumStock × 2 − quantity, 1)` (restock up to twice the threshold) |
| Inventory value | `Σ quantity × purchasePrice` |

Status is **computed, not stored**, so it can never disagree with the quantity.

## 4. Technology stack

- **Frontend:** React 18, Vite, JavaScript, Tailwind CSS 3, React Router DOM 6, Axios, Recharts, Lucide React
- **Backend:** Node.js, Express 4, Mongoose 8, JWT (`jsonwebtoken`), `bcrypt`, `express-validator`, `cors`, `dotenv`
- **Database:** MongoDB (Atlas or local)
- **Testing:** Jest + Supertest + `mongodb-memory-server`
- **Tools:** VS Code, Git/GitHub, Code0 extension, Postman / Thunder Client

## 5. Application architecture

```
React (Vite :5173) --Axios + Bearer JWT--> Express API (:5000) --Mongoose--> MongoDB
```

Backend request flow: `route → protect (JWT) → validators → controller → model → errorMiddleware`

```
stockwise/
├── server/
│   ├── config/db.js                 # connect + detect transaction support
│   ├── controllers/                 # auth, product, inventory, dashboard logic
│   ├── middleware/                  # authMiddleware, validators, errorMiddleware
│   ├── models/                      # User, Product, InventoryTransaction
│   ├── routes/                      # URL → controller wiring
│   ├── utils/                       # ApiError, asyncHandler, response, stockStatus, transactions
│   ├── seed/seed.js                 # sample data
│   ├── tests/api.test.js            # Jest + Supertest
│   ├── app.js                       # Express app (importable by tests)
│   └── server.js                    # entry point (connect DB + listen)
├── client/
│   └── src/
│       ├── components/ (+ ui/)      # Sidebar, Topbar, ProductForm, Modal, Pagination ...
│       ├── context/                 # AuthContext, ToastContext
│       ├── hooks/                   # useFetch, useDebounce
│       ├── layouts/                 # DashboardLayout, AuthLayout
│       ├── pages/                   # Login, Register, Dashboard, Products, Inventory, LowStock, Reports, Settings
│       ├── services/                # centralized Axios + one file per API area
│       └── utils/format.js
└── docs/                            # Code0 guide, interview prep, commit plan, screenshots
```

### Atomic stock updates (important design decision)

A stock movement changes **two** things: the product quantity and the transaction log. They must succeed or fail together.

1. **The quantity change is one atomic MongoDB operation:** `findOneAndUpdate({ _id, quantity: { $gte: qty } }, { $inc: { quantity: -qty } })`. The "enough stock" check and the decrement happen in a single step, so two simultaneous requests can never push stock below zero.
2. **Both writes are wrapped in a MongoDB transaction** when the database supports it.

**Replica-set requirement:** multi-document transactions only work on a replica set or sharded cluster.

- **MongoDB Atlas** (including the free M0 tier) is a replica set → transactions work with no extra setup.
- **A plain local `mongod`** is standalone → transactions are *not* supported. The app detects this at startup and logs `Transactions: DISABLED`. It then falls back to the atomic `$inc` update (step 1) without the transaction wrapper. Overselling is still impossible; the only theoretical gap is a crash between the two writes.
- **To get transactions locally:** run a single-node replica set:
  ```bash
  mongod --replSet rs0 --dbpath ./data/db
  # in another terminal, once:
  mongosh --eval "rs.initiate()"
  # then use: MONGO_URI=mongodb://127.0.0.1:27017/stockwise?replicaSet=rs0
  ```

## 6. Database design

**User:** `name`, `email` (unique, lowercase), `password` (bcrypt hash, `select: false`), timestamps

**Product:** `name`, `sku` (unique, uppercase), `category`, `description`, `purchasePrice` (≥ 0), `sellingPrice` (≥ 0), `quantity` (integer ≥ 0), `minimumStock` (integer ≥ 0), `supplier`, timestamps. Virtuals: `stockStatus`, `suggestedReorderQty`. Indexes: unique `sku`, `name`, `category`, `quantity`.

**InventoryTransaction:** `product` (ref), `productName` + `sku` (snapshots so history survives product deletion), `type` (`STOCK_IN`/`STOCK_OUT`), `quantity` (integer ≥ 1), `previousQuantity`, `updatedQuantity`, `note`, `user` (ref), `date`. Indexes: `product`, `date`.

Relationships: User 1—N Transactions, Product 1—N Transactions. Transactions are *referenced* (not embedded) because they grow without bound.

## 7. API documentation

Base URL: `http://localhost:5000/api`. All endpoints except register/login need `Authorization: Bearer <token>`.

Success: `{ "success": true, "message": "...", "data": ... }`
Error: `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }] }`

### Auth
| Method | Endpoint | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `name, email, password` | 201 → `{ user, token }`; 409 if email exists |
| POST | `/auth/login` | `email, password` | 200 → `{ user, token }`; 401 on bad credentials |
| GET | `/auth/me` | - | current user |
| PUT | `/auth/change-password` | `currentPassword, newPassword` | |

### Products
| Method | Endpoint | Notes |
|---|---|---|
| GET | `/products` | query: `search, category, status (IN_STOCK/LOW_STOCK/OUT_OF_STOCK), sortBy (name/price/quantity/createdAt), order (asc/desc), page, limit` |
| GET | `/products/categories` | distinct categories |
| GET | `/products/:id` | 400 invalid id, 404 missing |
| POST | `/products` | `name, sku, category, supplier, purchasePrice, sellingPrice` (+ optional `description, quantity, minimumStock`); 409 duplicate SKU |
| PUT | `/products/:id` | any editable field; `quantity` is **not** editable here (use inventory API) |
| DELETE | `/products/:id` | history is kept |

### Inventory
| Method | Endpoint | Body / query | Notes |
|---|---|---|---|
| POST | `/inventory/stock-in` | `productId, quantity, note?` | 201 → `{ product, transaction }` |
| POST | `/inventory/stock-out` | `productId, quantity, note?` | 400 if insufficient stock |
| GET | `/inventory/transactions` | `type, productId, page, limit` | newest first |

### Dashboard
| Method | Endpoint | Returns |
|---|---|---|
| GET | `/dashboard/stats` | totals, inventory value, low/out counts, status breakdown |
| GET | `/dashboard/category-distribution` | per category: products, quantity, value |
| GET | `/dashboard/low-stock` | products with `quantity <= minimumStock` + suggested reorder |
| GET | `/dashboard/recent-activity?limit=` | latest transactions |
| GET | `/dashboard/most-updated?limit=` | products ranked by number of movements |
| GET | `/dashboard/movement-trend?days=` | units in/out per day |

**Status codes used:** 200, 201, 400 (validation / invalid id / insufficient stock), 401 (missing/invalid token, bad login), 404, 409 (duplicate SKU/email), 500. (403 is reserved for role-based restrictions, which this app does not have.)

## 8. Installation

**Prerequisites:** Node.js 18+ (20/22 recommended), npm, Git, a MongoDB Atlas account (free) *or* local MongoDB.

```bash
git clone <your-repo-url>
cd stockwise
```

### Backend
```bash
cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env (see below)
npm run seed                # optional: loads sample data + demo user
npm run dev                 # API on http://localhost:5000
```
Expected output:
```
MongoDB connected: <host>/stockwise
Transactions: ENABLED (replica set detected)
StockWise API listening on http://localhost:5000
```
Check: open http://localhost:5000/api/health

### Frontend
```bash
cd client
npm install
npm run dev                 # http://localhost:5173
```
The Vite dev server proxies `/api` to `localhost:5000`, so no frontend env file is needed in development.

### Demo login (after `npm run seed`)
`demo@stockwise.com` / `Demo@123` - local demo data only. Or just register a new account.

## 9. Environment variables (`server/.env`)

| Variable | Description |
|---|---|
| `PORT` | API port (default 5000) |
| `NODE_ENV` | `development` or `production` |
| `MONGO_URI` | MongoDB connection string (Atlas, or local) |
| `JWT_SECRET` | long random string; generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | token lifetime, e.g. `7d` |
| `CLIENT_URL` | allowed CORS origin(s), default `http://localhost:5173` |

`client/.env` (optional, production builds only): `VITE_API_URL=https://your-api/api`

**Never commit `.env`.** Only `.env.example` files are tracked.

## 10. Screenshots

Add your own screenshots in `docs/screenshots/` (see the list in that folder), then they will display here:

![Login](docs/screenshots/login.png)
![Dashboard](docs/screenshots/dashboard.png)
![Products](docs/screenshots/products.png)
![Inventory](docs/screenshots/inventory.png)
![Low stock alerts](docs/screenshots/alerts.png)
![Reports](docs/screenshots/reports.png)

## 11. Testing

### Automated backend tests (Jest + Supertest)
```bash
cd server
npm test
```
`npm test` starts an in-memory MongoDB **replica set** (so transactions are exercised). The first run downloads a `mongod` binary, so it needs internet access. To use your own database instead (use a throwaway DB, collections are wiped):
```bash
TEST_MONGO_URI="mongodb+srv://.../stockwise_test" npm test
```
Windows PowerShell: `$env:TEST_MONGO_URI="..."; npm test`

**What the suite covers (28 test blocks, 33 cases counting the parameterized unauthorized-access test):** registration (incl. hashed password, duplicate email, invalid input), login, invalid credentials, `/me`, unauthorized access to every protected area, create/update/delete product, duplicate SKU (create and update), negative prices/quantities, invalid and missing IDs, search/category/status/sort/pagination, stock-in, stock-out, insufficient stock (no data changed), **concurrent stock-outs never going negative**, transaction history surviving product deletion, low-stock calculation and reorder suggestions, dashboard stats, empty database, malformed JSON, change password.

### Test results

> Fill this table in after running the tests on your machine. Do not record results you have not actually seen.

| Date | Command | Result | Notes |
|---|---|---|---|
| _your date_ | `cd server && npm test` | _passed / failed (x of y)_ | |

### Manual testing
Import the checklist from `docs/MANUAL_TEST_CHECKLIST.md` into Postman / Thunder Client or walk through the UI.

### Frontend checks done during development
Production build (`npm run build`) compiles without errors. Form validation, navigation, auth, CRUD, search/filter, dashboard loading and error/loading states are verified manually with the checklist above.

## 12. Code0 AI development experience

> **Write this section yourself from your real usage.** Do not paste anything you did not actually do.
> See `docs/CODE0_GUIDE.md` for suggested activities and a template.

## 13. Known limitations

- JWT is stored in `localStorage` (simple, but exposed to XSS; httpOnly cookies are safer).
- Single role - every logged-in user can manage all data (no admin/staff roles, hence no 403 paths).
- No rate limiting or account lockout on login.
- No email notifications - alerts are shown inside the app only.
- The inventory page loads up to 500 products into its product picker; a very large catalogue would need a searchable async select.
- Single currency (₹) and no multi-warehouse support.
- Automated tests cover the backend; the frontend is verified manually (no Vitest suite yet).
- The JS bundle is ~720 kB (no code-splitting yet).

## 14. Future improvements

- Role-based access control (admin / staff) using 403 responses
- httpOnly-cookie sessions + refresh tokens, login rate limiting (`express-rate-limit`)
- CSV export of reports; barcode scanning
- Email/WhatsApp low-stock notifications
- Purchase orders and supplier management
- Frontend tests with Vitest + React Testing Library
- Route-level code splitting

---

Documentation: [`docs/INTERVIEW_PREP.md`](docs/INTERVIEW_PREP.md) · [`docs/CODE0_GUIDE.md`](docs/CODE0_GUIDE.md) · [`docs/COMMIT_PLAN.md`](docs/COMMIT_PLAN.md) · [`docs/MANUAL_TEST_CHECKLIST.md`](docs/MANUAL_TEST_CHECKLIST.md)
#   s t o c k w i s e  
 #   s t o c k w i s e  
 #   s t o c k w i s e  
 #   s t o c k w i s e  
 