# Git commit plan

Small, meaningful commits (Conventional Commits style). Commit after each working step.

```bash
git init
git branch -M main
```

| # | Commit message |
|---|---|
| 1 | `chore: initialize repository with gitignore and readme skeleton` |
| 2 | `chore(server): initialize express project and dependencies` |
| 3 | `feat(server): add mongodb connection and transaction detection` |
| 4 | `feat(server): add user, product and inventory transaction models` |
| 5 | `feat(server): add central error handling and api response helpers` |
| 6 | `feat(auth): add register, login and jwt protect middleware` |
| 7 | `feat(products): add product CRUD with search, filters and pagination` |
| 8 | `feat(inventory): add atomic stock-in/out with transaction history` |
| 9 | `feat(dashboard): add stats, category distribution and low-stock endpoints` |
| 10 | `test(server): add jest and supertest integration tests` |
| 11 | `chore(server): add seed script with sample data` |
| 12 | `chore(client): scaffold vite react app with tailwind` |
| 13 | `feat(client): add axios service layer and auth context` |
| 14 | `feat(client): add layout, sidebar, topbar and protected routes` |
| 15 | `feat(client): add login and register pages` |
| 16 | `feat(client): add dashboard with recharts` |
| 17 | `feat(client): add product management page and form` |
| 18 | `feat(client): add inventory page and history table` |
| 19 | `feat(client): add low-stock alerts and reports pages` |
| 20 | `feat(client): add settings page with change password` |
| 21 | `docs: add screenshots, code0 experience and test results to readme` |
| 22 | `fix: <describe any bug you actually fixed>` |

Push:

```bash
git remote add origin https://github.com/<your-username>/stockwise.git
git push -u origin main
```

Before pushing: run `git status` and confirm no `.env` file is listed.
