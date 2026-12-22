const bcrypt = require('bcrypt');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken } = require('../utils/token');

// Compared against when the email does not exist. Without it, "no such user" would
// answer much faster than "wrong password", and the timing would reveal who has an account.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

// The only user fields we ever send to the browser.
function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt };
}

async function register(req, res) {
  const { name, email, password, role } = req.body;

  if (await User.exists({ email })) throw new AppError(409, 'That email is already registered');

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash, role });

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}

async function login(req, res) {
  const { email, password } = req.body;

  // passwordHash is hidden by default in the model, so we ask for it here.
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  const matches = Boolean(user) && passwordOk;

  // Same message for both cases, so nobody can probe which emails exist.
  if (!matches) throw new AppError(401, 'Wrong email or password');

  res.json({ token: signToken(user), user: publicUser(user) });
}

function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

async function listUsers(req, res) {
  const users = await User.find().sort({ createdAt: 1, _id: 1 });
  res.json({ users: users.map(publicUser) });
}

module.exports = { register, login, me, listUsers };
