/**
 * Custom error class carrying an HTTP status code.
 * Controllers throw it; the central error middleware turns it into a JSON response.
 */
class ApiError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors; // optional: [{ field, message }]
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
