/**
 * Consistent success response shape for the whole API:
 *   { success: true, message: "...", data: ... }
 * Errors use { success: false, message: "...", errors?: [...] } (see errorMiddleware).
 */
const sendSuccess = (res, data = null, message = 'OK', statusCode = 200) =>
  res.status(statusCode).json({ success: true, message, data });

/** Parses ?page & ?limit safely and returns values for skip/limit. */
const getPagination = (query, { defaultLimit = 10, maxLimit = 500 } = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
};

const buildPagination = ({ page, limit, total }) => ({
  page,
  limit,
  total,
  pages: Math.max(Math.ceil(total / limit), 1),
});

module.exports = { sendSuccess, getPagination, buildPagination };
