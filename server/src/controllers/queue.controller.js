const QueueEntry = require('../models/QueueEntry');
const Restaurant = require('../models/Restaurant');
const Table = require('../models/Table');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const { loadSituation, freeTablesFor } = require('../services/queue');
const { estimateWaits } = require('../services/waitTime');

async function findRestaurant(id) {
  const restaurant = await Restaurant.findOne({ _id: id, isApproved: true });
  if (!restaurant) throw new AppError(404, 'Restaurant not found');
  return restaurant;
}

async function ensureATableFits(restaurantId, partySize) {
  const fits = await Table.exists({ restaurant: restaurantId, isActive: true, capacity: { $gte: partySize } });
  if (!fits) throw new AppError(400, `This restaurant has no single table for ${partySize} guests`);
}

// ---------- customer side ----------

// "If I joined right now, how long would I wait?"
async function preview(req, res) {
  const { restaurant: id, partySize } = req.valid.query;
  const restaurant = await findRestaurant(id);
  await ensureATableFits(restaurant._id, partySize);

  const situation = await loadSituation(restaurant);
  // Put an imaginary group at the back of the line and read off its wait.
  const waits = estimateWaits(situation.plan, [...situation.waiting, { partySize }], situation.avg);
  res.json({ groupsAhead: situation.waiting.length, estimatedWait: waits.at(-1) });
}

async function join(req, res) {
  const { partySize } = req.body;
  const restaurant = await findRestaurant(req.body.restaurant);
  await ensureATableFits(restaurant._id, partySize);

  try {
    const entry = await QueueEntry.create({
      user: req.user._id,
      restaurant: restaurant._id,
      partySize,
      inQueue: true,
    });
    res.status(201).json({ id: entry.id });
  } catch (err) {
    // The unique index on (user, inQueue) fired: they are already in a queue.
    if (err.code === 11000) throw new AppError(409, 'You are already in a queue. Leave it before joining another');
    throw err;
  }
}

// What the customer's screen polls every few seconds.
async function mine(req, res) {
  const user = req.user._id;
  const entry =
    (await QueueEntry.findOne({ user, inQueue: true })) ||
    (await QueueEntry.findOne({ user, joinedAt: { $gt: new Date(Date.now() - 12 * 60 * 60 * 1000) } })
      .sort({ joinedAt: -1 }));
  if (!entry) return res.json({ entry: null });

  const restaurant = await Restaurant.findById(entry.restaurant);
  const result = {
    id: entry.id,
    status: entry.status,
    partySize: entry.partySize,
    wasSeated: Boolean(entry.seatedAt),
    restaurant: { id: restaurant?.id, name: restaurant?.name ?? 'Restaurant removed' },
  };

  if (entry.status === 'waiting' && restaurant) {
    const situation = await loadSituation(restaurant);
    const index = situation.waiting.findIndex((e) => e._id.equals(entry._id));
    if (index !== -1) {
      result.position = index + 1;
      result.estimatedWait = situation.waits[index];
    }
  }
  if (entry.table) {
    const table = await Table.findById(entry.table);
    result.tableLabel = table?.label;
  }
  if (entry.status === 'called') {
    result.expiresAt = new Date(entry.calledAt.getTime() + env.noShowMinutes * 60 * 1000);
  }
  res.json({ entry: result });
}

async function leave(req, res) {
  const filter = { _id: req.valid.params.id, user: req.user._id };
  const entry = await QueueEntry.findOneAndUpdate(
    { ...filter, status: { $in: ['waiting', 'called'] } },
    { $set: { status: 'left' }, $unset: { inQueue: 1, table: 1 } },
    { returnDocument: 'after' }
  );
  if (!entry) {
    if (!(await QueueEntry.exists(filter))) throw new AppError(404, 'Queue entry not found');
    throw new AppError(409, 'You are no longer in this queue');
  }
  res.json({ status: entry.status });
}

// ---------- staff side (runs after loadMyRestaurant) ----------

async function staffView(req, res) {
  const situation = await loadSituation(req.restaurant);
  const holders = await QueueEntry.find({ restaurant: req.restaurant._id, table: { $exists: true } })
    .populate('user', 'name')
    .populate('table', 'label');
  await QueueEntry.populate(situation.waiting, { path: 'user', select: 'name' });

  const describe = (e) => ({
    id: e.id,
    name: e.user?.name ?? 'Deleted user',
    partySize: e.partySize,
    status: e.status,
    joinedAt: e.joinedAt,
    calledAt: e.calledAt,
    seatedAt: e.seatedAt,
    tableLabel: e.table?.label,
  });

  res.json({
    waiting: situation.waiting.map((e, i) => ({ ...describe(e), estimatedWait: situation.waits[i] })),
    called: holders.filter((e) => e.status === 'called').map(describe),
    seated: holders.filter((e) => e.status === 'seated').map(describe),
    freeTables: freeTablesFor(situation, 1).map((t) => ({ label: t.label, capacity: t.capacity })),
  });
}

// Calls the longest-waiting group that fits a table which is free right now.
async function callNext(req, res) {
  const situation = await loadSituation(req.restaurant);
  if (situation.waiting.length === 0) throw new AppError(409, 'Nobody is waiting');

  for (const group of situation.waiting) {
    for (const table of freeTablesFor(situation, group.partySize)) {
      try {
        const called = await QueueEntry.findOneAndUpdate(
          { _id: group._id, status: 'waiting' }, // still waiting? (they may have just left)
          { $set: { status: 'called', calledAt: new Date(), table: table._id } },
          { returnDocument: 'after' }
        );
        if (!called) break; // this group is gone, try the next group
        return res.json({ id: called.id, tableLabel: table.label });
      } catch (err) {
        // 11000: another staff member gave this table away a moment ago. Try another table.
        if (err.code !== 11000) throw err;
      }
    }
  }
  throw new AppError(409, 'No free table fits any waiting group yet. Free a table first');
}

// Seat, skip, no-show and finish are all the same shape:
// "if the entry is in one of these statuses, apply this update".
function transition(from, buildUpdate, problem) {
  return async (req, res) => {
    const filter = { _id: req.valid.params.id, restaurant: req.restaurant._id };
    const entry = await QueueEntry.findOneAndUpdate(
      { ...filter, status: { $in: from } },
      buildUpdate(),
      { returnDocument: 'after' }
    );
    if (!entry) {
      if (!(await QueueEntry.exists(filter))) throw new AppError(404, 'Queue entry not found');
      throw new AppError(409, problem);
    }
    res.json({ status: entry.status });
  };
}

const seat = transition(
  ['called'],
  () => ({ $set: { status: 'seated', seatedAt: new Date() }, $unset: { inQueue: 1 } }),
  'Only a group that has been called can be seated'
);

const skip = transition(
  ['waiting', 'called'],
  // Back of the line, and give up the table if they had been offered one.
  () => ({ $set: { status: 'waiting', joinedAt: new Date(), calledAt: null }, $unset: { table: 1 } }),
  'Only a waiting or called group can be skipped'
);

const noShow = transition(
  ['called'],
  () => ({ $set: { status: 'no_show' }, $unset: { inQueue: 1, table: 1 } }),
  'Only a group that has been called can be marked as a no-show'
);

const finish = transition(
  ['seated'],
  () => ({ $set: { status: 'left' }, $unset: { table: 1 } }),
  'Only a seated group can be finished'
);

module.exports = { preview, join, mine, leave, staffView, callNext, seat, skip, noShow, finish };
