# Manual test checklist

Tick each box only after you have actually done it. Record the date and any bug you found.

## API (Postman / Thunder Client) - base URL `http://localhost:5000/api`

Set an environment variable `token` from the login response, and send `Authorization: Bearer {{token}}`.

- [ ] POST `/auth/register` valid → 201 with token
- [ ] POST `/auth/register` same email again → 409
- [ ] POST `/auth/register` short password / bad email → 400 with `errors[]`
- [ ] POST `/auth/login` valid → 200
- [ ] POST `/auth/login` wrong password → 401
- [ ] GET `/auth/me` without token → 401; with token → 200
- [ ] GET `/products` without token → 401
- [ ] POST `/products` valid → 201
- [ ] POST `/products` duplicate SKU → 409
- [ ] POST `/products` negative price → 400
- [ ] GET `/products?search=...&category=...&status=LOW_STOCK&sortBy=price&order=asc&page=1&limit=5`
- [ ] GET `/products/not-an-id` → 400; GET `/products/<valid but unknown id>` → 404
- [ ] PUT `/products/:id` change name/price → 200 (quantity unchanged)
- [ ] DELETE `/products/:id` → 200; again → 404
- [ ] POST `/inventory/stock-in` → 201, quantity increased
- [ ] POST `/inventory/stock-out` → 201, quantity decreased
- [ ] POST `/inventory/stock-out` more than available → 400, quantity unchanged
- [ ] GET `/inventory/transactions` shows the movements, newest first
- [ ] GET `/dashboard/stats`, `/category-distribution`, `/low-stock` return real numbers

## UI

- [ ] Register with mismatched passwords → inline error
- [ ] Login with wrong password → error message shown
- [ ] Visiting `/products` while logged out redirects to `/login`; after login returns to the page
- [ ] Refresh the browser while logged in → still logged in
- [ ] Logout → redirected to login; back button does not show protected data
- [ ] Add product with empty fields → validation messages; duplicate SKU → error on SKU field
- [ ] Edit a product; delete a product (confirmation dialog appears, Cancel works)
- [ ] Search, category filter, status filter, each sort option; clear filters; pagination
- [ ] Top-bar search navigates to Products with the term filled in
- [ ] Stock in / stock out; trying to remove more than available shows an error
- [ ] Dashboard numbers change after a stock movement
- [ ] Low Stock Alerts lists the right products; "Restock" pre-fills the inventory form
- [ ] Reports charts render; empty database shows empty states (not blank/crash)
- [ ] Stop the API server → pages show an error state with "Try again"
- [ ] Resize to phone width → sidebar becomes a slide-over menu, tables scroll horizontally
