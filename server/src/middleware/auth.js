const User = require('../models/User');
const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/token');

// Authentication: WHO are you? Puts the logged-in user on req.user.
async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Please log in');

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new AppError(401, 'Your session is invalid or has expired');
  }

  // Load the user fresh, so a deleted user or a changed role takes effect now.
  const user = await User.findById(payload.sub);
  if (!user) throw new AppError(401, 'This account no longer exists');

  req.user = user;
  next();
}

// Authorisation: are you ALLOWED? Use after requireAuth.
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    throw new AppError(403, 'You are not allowed to do this');
  }
  next();
};

module.exports = { requireAuth, requireRole };
