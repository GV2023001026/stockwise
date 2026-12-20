# Code0 usage guide

Frigga Cloud requires genuine use of the **Code0** VS Code extension
(https://marketplace.visualstudio.com/items?itemName=frigga.code0).

**Rules:** use it for real, keep your own notes/screenshots as you go, and only document what actually happened. Reviewers can tell the difference. If Code0 gives a wrong or weak answer, that is *good material* - note what you changed and why.

I have not used Code0 and cannot describe its output. The prompts below are suggestions; adapt them to the features Code0 actually offers (chat, inline edits, explain, etc.).

---

## Activity 1 - Understand the architecture

- **Ask Code0:** "Explain the request flow from `server/routes/inventoryRoutes.js` through to the database. What does each middleware do?" / "Summarize how `AuthContext` and `ProtectedRoute` work together."
- **Should help you:** build a mental map of routes → middleware → controller → model, and frontend context → services → pages.
- **You verify independently:** open each file it mentions and confirm the explanation matches the code; add a `console.log` in `protect` and watch it run on a request.
- **Final result:** a short note in your README ("how I used Code0 to understand the codebase") plus any thing it explained wrongly.

## Activity 2 - Reusable React component

- **Ask Code0:** "Create a reusable `Pagination` / `EmptyState` component with props X. Keep it Tailwind-only." (Or review the existing `components/ui/*` and suggest improvements, e.g. accessibility.)
- **Should help you:** draft or improve a component quickly.
- **You verify:** it renders in all states (empty, one page, many pages), props are named sensibly, no unused imports, keyboard focus works.
- **Final result:** a component you can explain line-by-line; commit message such as `refactor(ui): improve Pagination accessibility (reviewed with Code0)`.

## Activity 3 - Express REST API

- **Ask Code0:** "Add a `GET /api/products/export` endpoint that returns CSV of products, following the style of `productController.js`." (or any small, real endpoint)
- **Should help you:** scaffold route + controller + validation consistent with the existing pattern.
- **You verify:** test in Postman/Thunder Client: success, no token (401), empty data; confirm it uses `asyncHandler`, `sendSuccess`/error format, and `protect`.
- **Final result:** a working, tested endpoint and a test case in `server/tests/`.

## Activity 4 - MongoDB integration and debugging

- **Ask Code0:** "Why might `Product.find` with `$expr` not use an index? How can I check?" / paste a real error you hit (for example a duplicate key or CastError) and ask for the cause.
- **Should help you:** understand query behaviour or diagnose a real error.
- **You verify:** run `.explain('executionStats')` in `mongosh` or Compass; reproduce and fix the error yourself; read the Mongoose/MongoDB docs for the claim.
- **Final result:** a documented finding (e.g. "status filter uses `$expr`, so it scans; fine at this scale; would add a stored `status` field or compound index at larger scale").

## Activity 5 - Refactor and review tests

- **Ask Code0:** "Review `server/tests/api.test.js` and list missing edge cases." / "Suggest a refactor to remove duplication in `productController.js`."
- **Should help you:** spot gaps and cleanups.
- **You verify:** run `npm test` before and after; only accept changes you understand; reject suggestions that add needless complexity.
- **Final result:** at least one new test or one clean refactor with the test run output before/after.

---

## Template for README section 12 (fill in with your real experience)

```md
## Code0 AI development experience

**Setup:** installed Code0 from the VS Code Marketplace on <date>.

| # | Task | What I asked | What Code0 did | What I changed / verified |
|---|------|--------------|----------------|---------------------------|
| 1 | ... | "..." | ... | ... |

**What worked well:** ...
**Where it fell short:** ...
**What I learned:** ...
Screenshots: docs/screenshots/code0-1.png ...
```

Keep real screenshots of the extension in use in `docs/screenshots/` (`code0-1.png`, ...).
