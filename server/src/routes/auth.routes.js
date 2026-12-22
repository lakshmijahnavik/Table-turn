const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const controller = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { registerSchema, loginSchema } = require('../validators/auth.schemas');
const AppError = require('../utils/AppError');

// Slows down password guessing: 20 failed tries per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  handler: (req, res, next) => next(new AppError(429, 'Too many attempts. Try again in 15 minutes')),
});

router.post('/register', authLimiter, validate(registerSchema), controller.register);
router.post('/login', authLimiter, validate(loginSchema), controller.login);
router.get('/me', requireAuth, controller.me);
router.get('/users', requireAuth, requireRole('admin'), controller.listUsers);

module.exports = router;
