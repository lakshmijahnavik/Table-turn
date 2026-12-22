// The kitchen's view of one day. Runs after loadMyRestaurant.
const Booking = require('../models/Booking');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const QueueEntry = require('../models/QueueEntry');
const { toDate, dayFromToday } = require('../utils/slots');
const { summarise, groupIntoSlots } = require('../services/prepSummary');

async function summary(req, res) {
  const date = req.valid.query.date ?? dayFromToday(0);
  const restaurant = req.restaurant._id;
  const dayStart = toDate(date, '00:00');
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const thatDay = { $gte: dayStart, $lt: dayEnd };

  const [bookings, seated, waiting] = await Promise.all([
    // Bookings that are happening (cancelled and no-show ones need no food).
    Booking.find({ restaurant, startTime: thatDay, status: { $in: ['confirmed', 'seated', 'completed'] } })
      .populate('user', 'name')
      .populate('table', 'label'),
    // Queue groups that got a table that day, including ones that have since left.
    QueueEntry.find({ restaurant, seatedAt: thatDay, status: { $in: ['seated', 'left'] } })
      .populate('user', 'name')
      .populate('table', 'label'),
    // Queue groups with no seating time yet. They only make sense for today.
    date === dayFromToday(0)
      ? QueueEntry.find({ restaurant, status: { $in: ['waiting', 'called'] } })
          .sort({ joinedAt: 1 })
          .populate('user', 'name')
          .populate('table', 'label')
      : [],
  ]);

  // Fetch all the pre-orders for these visits in one query, then match them up.
  const queueEntries = [...seated, ...waiting];
  const [orders, menu] = await Promise.all([
    Order.find({
      restaurant,
      status: { $ne: 'cancelled' },
      $or: [
        { booking: { $in: bookings.map((b) => b._id) } },
        { queueEntry: { $in: queueEntries.map((e) => e._id) } },
      ],
    }),
    MenuItem.find({ restaurant }).select('name'),
  ]);
  const orderFor = new Map(orders.map((o) => [(o.booking ?? o.queueEntry).toString(), o]));
  const dishNames = new Map(menu.map((m) => [m.id, m.name]));

  const visit = (doc, time, where) => ({
    name: doc.user?.name ?? 'Deleted user',
    partySize: doc.partySize,
    time,
    where,
    order: orderFor.get(doc.id) ?? null,
  });
  const tableOf = (doc) => (doc.table ? `Table ${doc.table.label}` : 'Queue');

  const timed = [
    ...bookings.map((b) => visit(b, b.startTime, tableOf(b))),
    ...seated.map((e) => visit(e, e.seatedAt, tableOf(e))),
  ];

  res.json({
    date,
    slots: groupIntoSlots(timed, dishNames, dayStart),
    waiting: summarise(waiting.map((e) => visit(e, e.joinedAt, e.status === 'called' ? tableOf(e) : 'Waiting')), dishNames),
  });
}

module.exports = { summary };
