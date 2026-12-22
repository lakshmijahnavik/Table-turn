// Database side of the queue: loads the current situation for one restaurant.
const Booking = require('../models/Booking');
const QueueEntry = require('../models/QueueEntry');
const Table = require('../models/Table');
const { remainingMinutes, earliestStart, estimateWaits } = require('./waitTime');

const MINUTE = 60 * 1000;

// How many more minutes the group holding a table will probably need it.
function minutesLeftFor(entry, avg, now) {
  if (entry.status === 'called') return avg; // about to sit down for a full meal
  return remainingMinutes(avg, (now - entry.seatedAt) / MINUTE);
}

async function loadSituation(restaurant) {
  const now = Date.now();
  const avg = restaurant.avgDiningMinutes;

  const [tables, holders, waiting] = await Promise.all([
    Table.find({ restaurant: restaurant._id, isActive: true }),
    QueueEntry.find({ restaurant: restaurant._id, table: { $exists: true } }),
    QueueEntry.find({ restaurant: restaurant._id, status: 'waiting' }).sort({ joinedAt: 1, _id: 1 }),
  ]);
  const bookings = await Booking.find({
    table: { $in: tables.map((t) => t._id) },
    status: { $in: ['confirmed', 'seated'] },
    endTime: { $gt: new Date(now) },
    startTime: { $lt: new Date(now + 24 * 60 * MINUTE) },
  });

  const plan = tables.map((table) => {
    const busy = bookings
      .filter((b) => b.table.equals(table._id))
      .map((b) => ({ from: Math.max(0, (b.startTime - now) / MINUTE), to: (b.endTime - now) / MINUTE }));
    const holder = holders.find((e) => e.table.equals(table._id));
    if (holder) busy.push({ from: 0, to: minutesLeftFor(holder, avg, now) });
    return { _id: table._id, label: table.label, capacity: table.capacity, busy, held: Boolean(holder) };
  });

  return { avg, plan, waiting, waits: estimateWaits(plan, waiting, avg) };
}

// Tables a walk-in group could sit at right now, smallest first:
// nobody from the queue is on it, and no booking needs it during the next meal.
function freeTablesFor(situation, partySize) {
  return situation.plan
    .filter((t) => !t.held && t.capacity >= partySize && earliestStart(t.busy, situation.avg) === 0)
    .sort((a, b) => a.capacity - b.capacity);
}

// Used by online booking: table id -> the time we expect the queue to give it back.
async function queueHolds(restaurant) {
  const holders = await QueueEntry.find({ restaurant: restaurant._id, table: { $exists: true } });
  const now = Date.now();
  return new Map(
    holders.map((e) => [e.table.toString(), now + minutesLeftFor(e, restaurant.avgDiningMinutes, now) * MINUTE])
  );
}

module.exports = { loadSituation, freeTablesFor, queueHolds };
