// Limits requests that CHANGE data (POST, PUT, PATCH, DELETE), per IP address.
// Reads are not counted, because our live screens poll every few seconds.
const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');
const AppError = require('../utils/AppError');

module.exports = rateLimit({
  windowMs: 60 * 1000,
  limit: env.writeLimitPerMinute,
  skip: (req) => ['GET', 'HEAD', 'OPTIONS'].includes(req.method),
  handler: (req, res, next) => next(new AppError(429, 'Too many requests. Wait a minute and try again')),
});
