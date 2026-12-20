const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Protects a route: expects "Authorization: Bearer <token>".
 * On success attaches the user document to req.user.
 * jwt.verify throws JsonWebTokenError / TokenExpiredError which the error middleware maps to 401.
 */
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new ApiError(401, 'Not authorized. Token missing');
  }

  const token = header.split(' ')[1];
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  const user = await User.findById(decoded.id);
  if (!user) throw new ApiError(401, 'User belonging to this token no longer exists');

  req.user = user;
  next();
});

module.exports = { protect };
