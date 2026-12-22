const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');
const Order = require('../models/Order');
const PrepLog = require('../models/PrepLog');
const AppError = require('../utils/AppError');

async function findMine(req) {
  const item = await MenuItem.findOne({ _id: req.valid.params.id, restaurant: req.restaurant._id });
  if (!item) throw new AppError(404, 'Menu item not found');
  return item;
}

// Public: the menu a customer sees. Approved restaurants and available dishes only.
async function listPublic(req, res) {
  const { restaurantId } = req.valid.params;
  if (!(await Restaurant.exists({ _id: restaurantId, isApproved: true }))) {
    throw new AppError(404, 'Restaurant not found');
  }
  const items = await MenuItem.find({ restaurant: restaurantId, isAvailable: true })
    .sort({ category: 1, name: 1 });
  res.json({ items });
}

// Owner: their full menu, including dishes marked unavailable.
async function listMine(req, res) {
  const items = await MenuItem.find({ restaurant: req.restaurant._id }).sort({ category: 1, name: 1 });
  res.json({ items });
}

async function create(req, res) {
  const item = await MenuItem.create({ ...req.body, restaurant: req.restaurant._id });
  res.status(201).json({ item });
}

async function update(req, res) {
  const item = await findMine(req);
  item.set(req.body);
  await item.save();
  res.json({ item });
}

async function remove(req, res) {
  const item = await findMine(req);
  const inUse =
    (await Order.exists({ 'items.menuItem': item._id })) || (await PrepLog.exists({ menuItem: item._id }));
  if (inUse) {
    throw new AppError(409, 'This dish appears in orders or prep logs, so it cannot be deleted. Mark it unavailable instead');
  }
  await item.deleteOne();
  res.status(204).end();
}

module.exports = { listPublic, listMine, create, update, remove };
