const Restaurant = require('../models/Restaurant');
const AppError = require('../utils/AppError');

// What a member of the public may see (no owner id).
const PUBLIC_FIELDS = 'name address city cuisine openingHours avgDiningMinutes';

// Users type things like "(" into search boxes. Escape them so they are
// treated as normal characters and not as regular-expression syntax.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function listApproved(req, res) {
  const { search, cuisine } = req.valid.query;
  const filter = { isApproved: true };

  if (cuisine) filter.cuisine = cuisine;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i'); // i = ignore upper/lower case
    filter.$or = [{ name: pattern }, { cuisine: pattern }, { address: pattern }, { city: pattern }];
  }

  const [restaurants, cuisines] = await Promise.all([
    Restaurant.find(filter).select(PUBLIC_FIELDS).sort({ name: 1 }),
    Restaurant.distinct('cuisine', { isApproved: true }), // options for the dropdown
  ]);
  res.json({ restaurants, cuisines: cuisines.sort() });
}

async function getApproved(req, res) {
  const restaurant = await Restaurant.findOne({ _id: req.valid.params.id, isApproved: true })
    .select(PUBLIC_FIELDS);
  if (!restaurant) throw new AppError(404, 'Restaurant not found');
  res.json({ restaurant });
}

async function getMine(req, res) {
  // null is a normal answer here: the owner has not created a profile yet.
  const restaurant = await Restaurant.findOne({ owner: req.user._id });
  res.json({ restaurant });
}

async function createMine(req, res) {
  if (await Restaurant.exists({ owner: req.user._id })) {
    throw new AppError(409, 'You already have a restaurant profile');
  }
  const restaurant = await Restaurant.create({ ...req.body, owner: req.user._id });
  res.status(201).json({ restaurant });
}

async function updateMine(req, res) {
  req.restaurant.set(req.body);
  await req.restaurant.save();
  res.json({ restaurant: req.restaurant });
}

async function listForAdmin(req, res) {
  const restaurants = await Restaurant.find()
    .populate('owner', 'name email') // swap the owner id for the owner's name and email
    .sort({ isApproved: 1, name: 1 }); // pending ones first
  res.json({ restaurants });
}

async function setApproval(req, res) {
  const restaurant = await Restaurant.findByIdAndUpdate(
    req.valid.params.id,
    { isApproved: req.body.isApproved },
    { returnDocument: 'after' }
  );
  if (!restaurant) throw new AppError(404, 'Restaurant not found');
  res.json({ restaurant });
}

module.exports = { listApproved, getApproved, getMine, createMine, updateMine, listForAdmin, setApproval };
