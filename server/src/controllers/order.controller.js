const Booking = require('../models/Booking');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const QueueEntry = require('../models/QueueEntry');
const Restaurant = require('../models/Restaurant');
const AppError = require('../utils/AppError');
const env = require('../config/env');

// A pre-order belongs to a booking or to a queue entry. This function loads
// whichever one the URL points at, and works out if ordering is still allowed.
async function loadTarget(req) {
  const { kind, id } = req.valid.params;
  const mine = { _id: id, user: req.user._id }; // someone else's id is simply "not found"

  if (kind === 'booking') {
    const booking = await Booking.findOne(mine);
    if (!booking) throw new AppError(404, 'Booking not found');

    let closedReason = null;
    if (booking.status !== 'confirmed') closedReason = 'This booking is no longer open for pre-orders';
    else if (booking.startTime - Date.now() < env.preorderCutoffMinutes * 60000) {
      closedReason = `Pre-orders close ${env.preorderCutoffMinutes} minutes before your booking`;
    }
    return { field: 'booking', id: booking._id, restaurantId: booking.restaurant, closedReason };
  }

  const entry = await QueueEntry.findOne(mine);
  if (!entry) throw new AppError(404, 'Queue entry not found');
  const open = ['waiting', 'called'].includes(entry.status);
  return {
    field: 'queueEntry',
    id: entry._id,
    restaurantId: entry.restaurant,
    closedReason: open ? null : 'You can pre-order only while you are waiting or have been called',
  };
}

function describe(order) {
  if (!order || order.status === 'cancelled') return null;
  return {
    status: order.status,
    items: order.items.map((i) => ({ menuItem: i.menuItem, quantity: i.quantity })),
  };
}

const kitchenStarted = () => new AppError(409, 'The kitchen has already started this order, so it cannot be changed');

// Everything the pre-order page needs in one call.
async function show(req, res) {
  const target = await loadTarget(req);
  const [restaurant, menu, order] = await Promise.all([
    Restaurant.findById(target.restaurantId),
    MenuItem.find({ restaurant: target.restaurantId, isAvailable: true }).sort({ category: 1, name: 1 }),
    Order.findOne({ [target.field]: target.id }),
  ]);
  res.json({
    restaurant: { name: restaurant?.name ?? 'Restaurant removed' },
    menu,
    order: describe(order),
    closedReason: target.closedReason,
  });
}

// PUT: create the pre-order, or replace it if it already exists.
async function save(req, res) {
  const target = await loadTarget(req);
  if (target.closedReason) throw new AppError(409, target.closedReason);

  const restaurant = await Restaurant.exists({ _id: target.restaurantId, isApproved: true });
  if (!restaurant) throw new AppError(404, 'Restaurant not found');

  // Every dish must belong to THIS restaurant and be available today.
  const ids = req.body.items.map((i) => i.menuItem);
  const valid = await MenuItem.countDocuments({
    _id: { $in: ids }, restaurant: target.restaurantId, isAvailable: true,
  });
  if (valid !== ids.length) throw new AppError(400, 'One of those dishes is no longer available. Refresh and try again');

  // "Upsert" = update the order if it exists, insert it if it does not.
  // The status condition stops us from changing an order the kitchen has started.
  const upsert = () =>
    Order.findOneAndUpdate(
      { [target.field]: target.id, status: { $in: ['placed', 'cancelled'] } },
      {
        $set: { items: req.body.items, status: 'placed' },
        $setOnInsert: { user: req.user._id, restaurant: target.restaurantId },
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );

  let order;
  try {
    order = await upsert();
  } catch (err) {
    if (err.code !== 11000) throw err;
    // Either two saves arrived together (a second try will update the new order),
    // or the order exists but the kitchen has started it (a second try fails again).
    try {
      order = await upsert();
    } catch (again) {
      if (again.code === 11000) throw kitchenStarted();
      throw again;
    }
  }
  res.json({ order: describe(order) });
}

async function cancel(req, res) {
  const target = await loadTarget(req);
  if (target.closedReason) throw new AppError(409, target.closedReason);

  const order = await Order.findOneAndUpdate(
    { [target.field]: target.id, status: 'placed' },
    { $set: { status: 'cancelled' } }
  );
  if (!order) {
    const existing = await Order.findOne({ [target.field]: target.id });
    if (!existing || existing.status === 'cancelled') throw new AppError(404, 'There is no pre-order to cancel');
    throw kitchenStarted();
  }
  res.status(204).end();
}

// Staff: placed -> preparing -> served. Runs after loadMyRestaurant.
async function setStatus(req, res) {
  const { status } = req.body;
  const from = status === 'preparing' ? 'placed' : 'preparing';
  const filter = { _id: req.valid.params.id, restaurant: req.restaurant._id };

  const order = await Order.findOneAndUpdate(
    { ...filter, status: from },
    { $set: { status } },
    { returnDocument: 'after' }
  );
  if (!order) {
    if (!(await Order.exists(filter))) throw new AppError(404, 'Order not found');
    throw new AppError(409, `An order must be ${from} before it can be marked ${status}`);
  }
  res.json({ status: order.status });
}

module.exports = { show, save, cancel, setStatus };
