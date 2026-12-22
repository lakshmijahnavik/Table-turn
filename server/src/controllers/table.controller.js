// All of these run after loadMyRestaurant, so req.restaurant is the owner's own.
const Table = require('../models/Table');
const Booking = require('../models/Booking');
const QueueEntry = require('../models/QueueEntry');
const AppError = require('../utils/AppError');

async function ensureLabelIsFree(restaurantId, label, exceptId = null) {
  const clash = await Table.exists({ restaurant: restaurantId, label, _id: { $ne: exceptId } });
  if (clash) throw new AppError(409, `You already have a table called ${label}`);
}

async function findMine(req) {
  // Searching by id AND restaurant: another owner's table simply is "not found".
  const table = await Table.findOne({ _id: req.valid.params.id, restaurant: req.restaurant._id });
  if (!table) throw new AppError(404, 'Table not found');
  return table;
}

async function list(req, res) {
  const tables = await Table.find({ restaurant: req.restaurant._id });
  // "numeric: true" puts T2 before T10 (plain alphabetical order would not).
  tables.sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true }));
  res.json({ tables });
}

async function create(req, res) {
  await ensureLabelIsFree(req.restaurant._id, req.body.label);
  const table = await Table.create({ ...req.body, restaurant: req.restaurant._id });
  res.status(201).json({ table });
}

// Customers who already booked this table must still fit, and must still have a table.
async function ensureBookingsStillWork(table, changes) {
  const upcoming = { table: table._id, status: 'confirmed', endTime: { $gt: new Date() } };
  if (changes.isActive === false && (await Booking.exists(upcoming))) {
    throw new AppError(409, 'This table has upcoming bookings, so it cannot be deactivated yet');
  }
  if (changes.capacity < table.capacity) {
    const tooBig = await Booking.exists({ ...upcoming, partySize: { $gt: changes.capacity } });
    if (tooBig) throw new AppError(409, 'A group that has booked this table would no longer fit');
  }
}

async function update(req, res) {
  const table = await findMine(req);
  await ensureBookingsStillWork(table, req.body);
  if (req.body.label) await ensureLabelIsFree(req.restaurant._id, req.body.label, table._id);
  table.set(req.body);
  await table.save();
  res.json({ table });
}

async function remove(req, res) {
  const table = await findMine(req);
  if (await Booking.exists({ table: table._id })) {
    throw new AppError(409, 'This table has bookings, so it cannot be deleted. Deactivate it instead');
  }
  if (await QueueEntry.exists({ table: table._id })) {
    throw new AppError(409, 'A queue group is using this table right now. Finish or skip them first');
  }
  await table.deleteOne();
  res.status(204).end();
}

module.exports = { list, create, update, remove };
