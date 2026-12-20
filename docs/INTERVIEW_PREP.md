# StockWise - Interview preparation

Read the code while you read this. For each point, open the file named and be able to say what each line does.

---

## 1. Two-minute project explanation

> "StockWise is a full-stack inventory management app I built with the MERN stack. It solves a common small-business problem: not knowing how much stock you have or what needs reordering.
>
> Users register and log in with JWT authentication. They manage products with full CRUD, search, filtering, sorting and pagination. The core feature is inventory movements: stock-in and stock-out. Every movement is saved in a transaction history with the before and after quantity and the user who did it, and stock can never go negative.
>
> The dashboard, low-stock alerts and reports are all calculated by MongoDB aggregation pipelines - nothing is mocked. The frontend is React with Vite and Tailwind, with Recharts for charts. The backend is Express with an MVC-style structure, centralized error handling, request validation and consistent JSON responses.
>
> One design decision I'm proud of is the stock update: it's a single atomic `findOneAndUpdate` with `$inc` and a quantity check, wrapped in a MongoDB transaction together with the history record, so concurrent requests can't oversell and the log can't drift from the real quantity."

## 2. Architecture

- Three tiers: React SPA → Express REST API → MongoDB.
- Backend layers: **routes** (URL mapping) → **middleware** (auth, validation) → **controllers** (business logic) → **models** (schema + DB access). Errors go to one **error middleware**.
- `app.js` builds the Express app; `server.js` connects to the DB and listens. Separating them lets Supertest import the app without opening a port.
- Frontend layers: **pages** (screens) use **components** (reusable UI), call **services** (Axios), and share state through **context** (auth, toasts). **hooks** hold reusable logic (`useFetch`, `useDebounce`).

## 3. Frontend and backend workflow (example: stock-out)

1. User fills the form on `Inventory.jsx`; client-side checks run (quantity ≥ 1, not above stock).
2. `inventoryService.stockOut()` calls `POST /api/inventory/stock-out` through the shared Axios instance, which adds `Authorization: Bearer <token>`.
3. Express: `protect` verifies the JWT and loads the user → `stockRules` validate the body → `inventoryController.stockOut`.
4. Controller starts a transaction: atomic `findOneAndUpdate` (with `quantity >= requested` in the filter) → create the `InventoryTransaction` → commit.
5. Response `{ success, message, data }`; the page shows a toast and reloads the product list and history.
6. If something fails, `errorMiddleware` returns the right status code and message, and the UI shows it inside the form.

## 4. MongoDB schema explanation

- **User:** unique lowercase email; password stored as a bcrypt hash with `select: false` so it's never returned by accident.
- **Product:** unique uppercase SKU (unique index → MongoDB itself rejects duplicates, which is safer than checking in code). Prices/quantities have `min: 0`; quantity and minimumStock must be integers. `stockStatus` and `suggestedReorderQty` are **virtuals** (computed, not stored).
- **InventoryTransaction:** references `Product` and `User` by ObjectId. It also **snapshots** product name and SKU so history stays readable if the product is deleted.
- **References vs embedding:** transactions are unbounded and queried on their own, so they are separate documents (referenced), not embedded in the product.
- **Indexes:** unique `sku`; `category`, `name`, `quantity` for filters/sorts; `date` descending for history.

## 5. JWT authentication

- Register/login: password is hashed with bcrypt (10 salt rounds) in a Mongoose `pre('save')` hook. Login compares with `bcrypt.compare`. Wrong email and wrong password return the **same** message so attackers can't discover which emails exist.
- Server signs a JWT `{ id }` with `JWT_SECRET`, expiring in 7 days, and returns it.
- Client saves the token in `localStorage`; an Axios request interceptor attaches `Authorization: Bearer <token>` to every call.
- `protect` middleware verifies the signature/expiry, loads the user, sets `req.user`; invalid/expired tokens become 401.
- Frontend: `AuthContext` restores the session on refresh by calling `/auth/me`; `ProtectedRoute` redirects anonymous users to `/login`; a response interceptor logs the user out on 401.
- **Trade-off to mention:** `localStorage` is readable by XSS; httpOnly cookies are safer but need CSRF handling. JWTs can't be revoked before expiry without extra infrastructure.

## 6. REST API design

- Resources are nouns (`/products`, `/inventory/transactions`); HTTP verbs express the action (GET read, POST create, PUT update, DELETE remove).
- Stateless: every request carries its own token.
- Consistent response envelope and correct status codes: 200/201 success, 400 bad input, 401 unauthenticated, 404 not found, 409 conflict (duplicate), 500 server error.
- Filtering, sorting and pagination use query parameters; lists return `pagination` metadata.

## 7. CRUD implementation (products)

- **Create:** validators → whitelist fields (`pick`) → `Product.create`; if opening quantity > 0, also write an "Initial stock" transaction in the same DB transaction.
- **Read:** build a filter from query params (regex search escaped to prevent regex injection), `sort`, `skip/limit`, and `countDocuments` for pagination.
- **Update:** `findById` → `set` whitelisted fields → `save()` so schema validators run. `quantity` is deliberately not editable here, so every stock change is recorded in the ledger.
- **Delete:** `findByIdAndDelete`, 404 if missing; history stays because it holds snapshots.

## 8. Error handling

- Controllers throw `ApiError(status, message)`; `asyncHandler` forwards rejected promises to `next()`.
- One `errorHandler` converts: Mongoose `ValidationError` → 400 with per-field errors; `CastError` (bad ObjectId) → 400; duplicate key `11000` → 409 with a friendly message; JWT errors → 401; malformed JSON → 400; everything else → 500 with details hidden in production.
- `notFound` handles unknown routes. Frontend: `getErrorMessage`/`getFieldErrors` turn API errors into messages shown in forms, toasts, or error states with a retry button.

## 9. Testing

- **Jest + Supertest** integration tests hit the real Express app and a real (in-memory replica set) MongoDB.
- Covered: auth flows and invalid credentials, unauthorized access, product CRUD, duplicate SKU, validation, filters/sort/pagination, stock in/out, insufficient stock, concurrency (parallel stock-outs never go negative), low-stock calculation, dashboard stats.
- Manual testing with Postman/Thunder Client and the UI checklist in `docs/MANUAL_TEST_CHECKLIST.md`.
- Be honest about limits: the frontend has no automated tests yet. Only quote results you have actually run.

## 10. Code0 usage (fill with your real experience)

Prepare 3 concrete stories: *what I asked, what it produced, what I verified or corrected.* Example shape: "I asked Code0 to explain the stock-out flow; it described X; I confirmed by adding a log in `protect`; it missed that Y, so I ...". Don't claim anything you didn't do.

---

## 11. Twenty likely questions with answers

**1. Why MERN?**
One language (JavaScript) across the stack, JSON flows end to end, flexible documents suit evolving product data, and React gives a fast component-based UI.

**2. What is the role of Express?**
It's the web framework on Node.js: it handles routing, parses JSON, runs middleware (auth, validation, errors) and sends responses.

**3. What is middleware?**
A function `(req, res, next)` that runs between the request and the final handler. Mine: `cors`, `express.json`, `protect`, validators, and the error handler.

**4. Why hash passwords, and why bcrypt?**
Never store plain text; if the DB leaks, hashes protect users. bcrypt is slow on purpose and adds a unique salt per password, which resists brute-force and rainbow-table attacks.

**5. How does JWT work?**
A signed token containing the user id and expiry. The server signs it with a secret; later it verifies the signature without a session lookup. The client sends it in the `Authorization` header.

**6. Where do you store the token, and what are the risks?**
`localStorage`. Risk: XSS can read it. Alternative: httpOnly + SameSite cookies, which need CSRF protection. I listed that as a known limitation.

**7. How do protected routes work in React?**
`ProtectedRoute` reads `user` and `loading` from `AuthContext`. While checking the saved token it shows a spinner; if no user, it redirects to `/login`; otherwise it renders the page.

**8. How do you prevent negative stock?**
Three layers: the UI checks, express-validator checks quantity ≥ 1, and the real guarantee is the database: `findOneAndUpdate` with filter `quantity >= requested` and `$inc` is one atomic operation. Schema `min: 0` is a final safety net.

**9. What if two users sell the last item at the same time?**
Both send an atomic conditional update. MongoDB serializes them on the document: the first matches and decrements, the second no longer matches the filter and gets "insufficient stock". My test fires parallel requests to prove it.

**10. What is a MongoDB transaction and why use it here?**
It makes multiple writes all-or-nothing. I need the quantity update and the history record to succeed together. Without it, a crash between them leaves the log inconsistent.

**11. Why do transactions need a replica set?**
They rely on the oplog and snapshot/majority machinery that only replica sets and sharded clusters have. Atlas is a replica set; a standalone local `mongod` isn't. My app detects this at startup and falls back to the atomic-update-only mode locally.

**12. Why is stock status computed instead of stored?**
A stored status could go stale if some code path forgets to update it. Computing from `quantity` and `minimumStock` makes it always correct. For list filtering I use `$expr` to compare the two fields.

**13. Referencing vs embedding - what did you choose?**
Transactions reference product and user by ObjectId, because they grow without limit and are queried independently. Embedding would bloat product documents (16 MB limit) and make history queries awkward.

**14. Why snapshot productName and SKU in transactions?**
So history remains meaningful after the product is deleted - an audit trail shouldn't lose its labels.

**15. How do you handle duplicate SKUs?**
A unique index on `sku`. A duplicate insert raises error code 11000; the error middleware maps it to 409 with "SKU already exists", and the form highlights the SKU field. This is race-safe, unlike "check then insert".

**16. How does the dashboard compute its numbers?**
A single aggregation `$group` with `$sum`, `$multiply` and `$cond` computes totals, value, and low/out counts in one DB round trip. Category distribution is a `$group` by category.

**17. How do search, filter, sort and pagination work?**
The API builds a Mongo filter (escaped, case-insensitive regex for search; exact match for category; `statusFilter` for status), applies a whitelisted sort field, then `skip((page-1)*limit).limit(limit)` and a `countDocuments` for total pages. The UI debounces typing so it doesn't call the API on every keystroke.

**18. How do you validate input?**
Both sides. The browser validates for fast feedback; the server validates again with express-validator (types, ranges, lengths), then Mongoose schema validators as a second layer. The client can't be trusted.

**19. What security measures did you implement, and what's missing?**
Implemented: bcrypt, JWT, protected routes, input validation, regex escaping, field whitelisting (prevents mass assignment), password hidden from queries, generic login error, CORS restricted to the frontend origin, secrets in env vars. Missing/next: rate limiting, helmet, httpOnly cookies, RBAC, audit of dependencies.

**20. What would you improve with more time?**
Role-based access (admin vs staff), CSV export, email alerts for low stock, purchase orders, frontend tests with Vitest, route-level code splitting, cursor-based pagination for very large histories.

---

### Bonus: how to explain a bug you fixed
Pick one real bug from your own debugging and prepare: **symptom → how you found the cause → fix → what you learned.** Interviewers value this more than a perfect story.
