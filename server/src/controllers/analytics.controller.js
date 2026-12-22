// Prep logs, the waste report and the demand forecast. All run after loadMyRestaurant.
const Booking = require('../models/Booking');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const PrepLog = require('../models/PrepLog');
const AppError = require('../utils/AppError');
const { toDate, dayFromToday, slotOf } = require('../utils/slots');
const { addDays, forecastFor, suggestedPrep, backtest } = require('../services/forecast');

async function getLogs(req, res) {
  const { date, slot } = req.valid.query;
  const restaurant = req.restaurant._id;
  const [menu, logs] = await Promise.all([
    MenuItem.find({ restaurant }).sort({ category: 1, name: 1 }),
    PrepLog.find({ restaurant, date, slot }),
  ]);
  const logFor = new Map(logs.map((log) => [log.menuItem.toString(), log]));

  res.json({
    rows: menu.map((dish) => {
      const log = logFor.get(dish.id);
      return {
        menuItem: dish.id,
        name: dish.name,
        category: dish.category,
        prepared: log ? log.prepared : null, // null = nothing logged yet
        sold: log ? log.sold : null,
      };
    }),
  });
}

async function saveLogs(req, res) {
  const { date, slot, rows } = req.body;
  const restaurant = req.restaurant._id;
  if (date > dayFromToday(0)) throw new AppError(400, 'You cannot log sales for a day that has not happened yet');

  const ids = rows.map((r) => r.menuItem);
  const owned = await MenuItem.countDocuments({ _id: { $in: ids }, restaurant });
  if (owned !== ids.length) throw new AppError(400, 'One of those dishes is not on your menu');

  // One upsert per dish, all sent to MongoDB in a single round trip.
  // `wasted` is calculated here, so it can never disagree with the other two numbers.
  await PrepLog.bulkWrite(
    rows.map(({ menuItem, prepared, sold }) => ({
      updateOne: {
        filter: { restaurant, date, slot, menuItem },
        update: { $set: { prepared, sold, wasted: prepared - sold } },
        upsert: true,
      },
    }))
  );
  res.json({ saved: rows.length });
}

const percent = (part, whole) => (whole ? (part / whole) * 100 : 0);

async function wasteReport(req, res) {
  const { days } = req.valid.query;
  const restaurant = req.restaurant._id;
  const to = dayFromToday(0);
  const from = addDays(to, -days);

  const [logs, menu] = await Promise.all([
    PrepLog.find({ restaurant, date: { $gte: from, $lte: to } }).lean(),
    MenuItem.find({ restaurant }),
  ]);
  const dishInfo = new Map(menu.map((m) => [m.id, m]));

  const totals = { prepared: 0, sold: 0, wasted: 0, wastedValue: 0 };
  const byDay = new Map();
  const byDish = new Map();

  for (const log of logs) {
    const dish = dishInfo.get(log.menuItem.toString());
    const value = log.wasted * (dish?.price ?? 0);
    totals.prepared += log.prepared;
    totals.sold += log.sold;
    totals.wasted += log.wasted;
    totals.wastedValue += value;

    const day = byDay.get(log.date) ?? { date: log.date, prepared: 0, sold: 0, wasted: 0 };
    day.prepared += log.prepared;
    day.sold += log.sold;
    day.wasted += log.wasted;
    byDay.set(log.date, day);

    const key = log.menuItem.toString();
    const row = byDish.get(key) ?? { name: dish?.name ?? 'Removed dish', prepared: 0, wasted: 0, wastedValue: 0 };
    row.prepared += log.prepared;
    row.wasted += log.wasted;
    row.wastedValue += value;
    byDish.set(key, row);
  }

  res.json({
    from,
    to,
    totals: { ...totals, wastePercent: percent(totals.wasted, totals.prepared) },
    daily: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
    dishes: [...byDish.values()]
      .map((d) => ({ ...d, wastePercent: percent(d.wasted, d.prepared) }))
      .sort((a, b) => b.wasted - a.wasted || a.name.localeCompare(b.name)),
  });
}

// Portions already pre-ordered through bookings for this day and slot.
async function preorderedFor(restaurant, date, slot) {
  const start = toDate(date, '00:00');
  const bookings = await Booking.find({
    restaurant,
    status: { $in: ['confirmed', 'seated', 'completed'] },
    startTime: { $gte: start, $lt: new Date(start.getTime() + 24 * 60 * 60 * 1000) },
  });
  const ids = bookings.filter((b) => slotOf(b.startTime) === slot).map((b) => b._id);
  const orders = await Order.find({ booking: { $in: ids }, status: { $ne: 'cancelled' } });

  const totals = new Map();
  for (const order of orders) {
    for (const item of order.items) {
      const key = item.menuItem.toString();
      totals.set(key, (totals.get(key) ?? 0) + item.quantity);
    }
  }
  return totals;
}

const round1 = (n) => (n === null ? null : Math.round(n * 10) / 10);

async function forecast(req, res) {
  const { date, slot } = req.valid.query;
  const restaurant = req.restaurant._id;
  const today = dayFromToday(0);
  if (date < today || date > addDays(today, 7)) throw new AppError(400, 'Pick a day between today and 7 days from now');

  const [menu, logs, preordered] = await Promise.all([
    MenuItem.find({ restaurant, isAvailable: true }),
    PrepLog.find({ restaurant, slot, date: { $gte: addDays(today, -40), $lt: today } }).lean(),
    preorderedFor(restaurant, date, slot),
  ]);

  const histories = new Map(); // dish id -> Map(day -> sold)
  for (const log of logs) {
    const key = log.menuItem.toString();
    if (!histories.has(key)) histories.set(key, new Map());
    histories.get(key).set(log.date, log.sold);
  }

  // Only completed days count as history, so we look no further than yesterday.
  const yesterday = addDays(today, -1);
  const items = menu.map((dish) => {
    const result = forecastFor(histories.get(dish.id) ?? new Map(), date, yesterday);
    const already = preordered.get(dish.id) ?? 0;
    return {
      menuItem: dish.id,
      name: dish.name,
      weekdayAverage: round1(result.weekday),
      trend: round1(result.trend),
      forecast: round1(result.forecast),
      preordered: already,
      suggested: suggestedPrep(result.forecast, already),
    };
  });
  items.sort((a, b) => (b.forecast ?? -1) - (a.forecast ?? -1) || a.name.localeCompare(b.name));
  res.json({ date, slot, items });
}

// How good is the forecast? Backtest it on the last 30 completed days.
async function accuracy(req, res) {
  const restaurant = req.restaurant._id;
  const today = dayFromToday(0);
  const lastDay = addDays(today, -1);
  const logs = await PrepLog.find({ restaurant, date: { $gte: addDays(today, -70), $lt: today } }).lean();

  // Total portions sold per day, for each slot.
  const totals = { lunch: new Map(), dinner: new Map() };
  for (const log of logs) {
    const map = totals[log.slot];
    map.set(log.date, (map.get(log.date) ?? 0) + log.sold);
  }

  const result = {};
  for (const slot of ['lunch', 'dinner']) {
    const test = backtest(totals[slot], lastDay, 30);
    result[slot] = { days: test.days, mape: round1(test.mape), naiveMape: round1(test.naiveMape) };
  }
  res.json(result);
}

module.exports = { getLogs, saveLogs, wasteReport, forecast, accuracy };
