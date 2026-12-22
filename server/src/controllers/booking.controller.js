const Booking = require('../models/Booking');
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const Table = require('../models/Table');
const AppError = require('../utils/AppError');
const { dayFromToday, slotsForDay, blocksFor } = require('../utils/slots');
const { sendBookingEmail } = require('../services/email');
const { queueHolds } = require('../services/queue');

const MAX_DAYS_AHEAD = 30;
const HOLDING = ['confirmed', 'seated']; // statuses that occupy a table

async function findRestaurant(id) {
  const restaurant = await Restaurant.findOne({ _id: id, isApproved: true });
  if (!restaurant) throw new AppError(404, 'Restaurant not found');
  return restaurant;
}

function checkDay(date) {
  // "YYYY-MM-DD" strings sort in date order, so we can compare them directly.
  if (date < dayFromToday(0)) throw new AppError(400, 'That date has already passed');
  if (date > dayFromToday(MAX_DAYS_AHEAD)) {
    throw new AppError(400, `You can book up to ${MAX_DAYS_AHEAD} days ahead`);
  }
}

// Never trust a time from the browser: it must be one of the slots we offer.
function findSlot(restaurant, date, time) {
  checkDay(date);
  const slot = slotsForDay(restaurant, date).find((s) => s.time === time);
  if (!slot) throw new AppError(400, 'The restaurant does not take bookings at that time');
  if (slot.startTime <= new Date()) throw new AppError(400, 'That time has already passed');
  return slot;
}

// A table with a queue group on it cannot be booked for a time before we expect them to leave.
const isHeldAt = (holds, table, startTime) => (holds.get(table.id) ?? 0) > startTime.getTime();

async function bookableTables(restaurant, partySize, startTime) {
  const [tables, holds] = await Promise.all([tablesThatFit(restaurant._id, partySize), queueHolds(restaurant)]);
  return tables.filter((t) => !isHeldAt(holds, t, startTime));
}

// Active tables big enough for the group, smallest first,
// so a couple does not take the only 8-seater.
function tablesThatFit(restaurantId, partySize) {
  return Table.find({ restaurant: restaurantId, isActive: true, capacity: { $gte: partySize } })
    .sort({ capacity: 1, _id: 1 });
}

// Tries each suitable table in turn. `save(tableId)` writes the booking.
// If someone else holds that table at that time, the unique index rejects the
// write with error 11000 and we move on to the next table.
async function claimATable(tables, save) {
  for (const table of tables) {
    try {
      return await save(table._id);
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  throw new AppError(409, 'No table is free for that time and party size. Please pick another slot');
}

function emailLater(kind, user, restaurant, booking) {
  // No "await": the customer should not wait for a mail server.
  sendBookingEmail(kind, { user, restaurant, booking });
}

async function availability(req, res) {
  const { restaurant: id, date, partySize, exclude } = req.valid.query;
  const restaurant = await findRestaurant(id);
  checkDay(date);

  const slots = slotsForDay(restaurant, date).filter((s) => s.startTime > new Date());
  const tables = await tablesThatFit(restaurant._id, partySize);
  if (slots.length === 0 || tables.length === 0) {
    return res.json({ slots: [], largeEnough: tables.length > 0 });
  }

  // One query for the whole day, then we do the overlap checks in memory.
  const filter = {
    table: { $in: tables.map((t) => t._id) },
    status: { $in: HOLDING },
    startTime: { $lt: slots.at(-1).endTime },
    endTime: { $gt: slots[0].startTime },
  };
  if (exclude) filter._id = { $ne: exclude };
  const bookings = await Booking.find(filter).select('+blocks');
  const holds = await queueHolds(restaurant);

  const result = slots.map((slot) => {
    const wanted = new Set(blocksFor(slot.startTime, slot.endTime));
    const busy = new Set(
      bookings
        .filter((b) => b.blocks?.some((block) => wanted.has(block)))
        .map((b) => b.table.toString())
    );
    return { time: slot.time, tablesLeft: tables.filter((t) => !busy.has(t.id) && !isHeldAt(holds, t, slot.startTime)).length };
  });

  res.json({ slots: result, largeEnough: true });
}

async function create(req, res) {
  const { date, time, partySize } = req.body;
  const restaurant = await findRestaurant(req.body.restaurant);
  const { startTime, endTime } = findSlot(restaurant, date, time);
  const tables = await bookableTables(restaurant, partySize, startTime);

  const booking = await claimATable(tables, (table) =>
    Booking.create({
      user: req.user._id,
      restaurant: restaurant._id,
      table,
      partySize,
      startTime,
      endTime,
      blocks: blocksFor(startTime, endTime),
    })
  );

  emailLater('confirmed', req.user, restaurant, booking);
  const { blocks, ...safe } = booking.toObject();
  res.status(201).json({ booking: safe });
}

async function listMine(req, res) {
  const bookings = await Booking.find({ user: req.user._id })
    .populate('restaurant', 'name address city')
    .populate('table', 'label')
    .sort({ startTime: 1 });
  res.json({ bookings });
}

async function getMine(req, res) {
  const booking = await Booking.findOne({ _id: req.valid.params.id, user: req.user._id });
  if (!booking) throw new AppError(404, 'Booking not found');
  res.json({ booking });
}

// Only your own booking, only while it is confirmed, only before it starts.
function changeableFilter(req) {
  return { _id: req.valid.params.id, user: req.user._id, status: 'confirmed', startTime: { $gt: new Date() } };
}

async function explainWhyNot(req) {
  const exists = await Booking.exists({ _id: req.valid.params.id, user: req.user._id });
  if (!exists) return new AppError(404, 'Booking not found');
  return new AppError(409, 'Only a confirmed booking that has not started yet can be changed');
}

async function cancel(req, res) {
  // One atomic update: mark it cancelled AND release its time blocks.
  const booking = await Booking.findOneAndUpdate(
    changeableFilter(req),
    { $set: { status: 'cancelled' }, $unset: { blocks: 1 } },
    { returnDocument: 'after' }
  );
  if (!booking) throw await explainWhyNot(req);

  const restaurant = await Restaurant.findById(booking.restaurant);
  if (restaurant) emailLater('cancelled', req.user, restaurant, booking);
  res.json({ booking });
}

async function reschedule(req, res) {
  const { date, time, partySize } = req.body;
  const current = await Booking.findOne(changeableFilter(req));
  if (!current) throw await explainWhyNot(req);

  // Food that is cooking (or eaten) is tied to the original time.
  if (await Order.exists({ booking: current._id, status: { $in: ['preparing', 'served'] } })) {
    throw new AppError(409, 'The kitchen has already started your pre-order, so this booking cannot be moved');
  }

  const restaurant = await findRestaurant(current.restaurant);
  const { startTime, endTime } = findSlot(restaurant, date, time);
  const tables = await bookableTables(restaurant, partySize, startTime);

  // The move is ONE update to ONE document. It either fully succeeds or changes
  // nothing, so a failed reschedule can never lose the customer's old table.
  const booking = await claimATable(tables, async (table) => {
    const updated = await Booking.findOneAndUpdate(
      changeableFilter(req),
      { $set: { table, partySize, startTime, endTime, blocks: blocksFor(startTime, endTime) } },
      { returnDocument: 'after' }
    );
    if (!updated) throw await explainWhyNot(req); // e.g. cancelled in another tab just now
    return updated;
  });

  emailLater('rescheduled', req.user, restaurant, booking);
  res.json({ booking });
}

module.exports = { availability, create, listMine, getMine, cancel, reschedule };
