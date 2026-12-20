/**
 * Wraps an async route handler so rejected promises are forwarded to next()
 * (and therefore to the central error middleware) without try/catch everywhere.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
