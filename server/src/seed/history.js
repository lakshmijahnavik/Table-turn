// Builds 60 days of past restaurant visits and what each group ordered.
//
// Every past order needs a booking or a queue entry to belong to, so each past
// visit is a finished queue entry (status "left"). The numbers look random but
// come from a seeded generator, so they are the same on every run.
const { toDate, dayFromToday, slotOf } = require('../utils/slots');

const env = require('../config/env');

const DAYS = 60;

// A tiny random number generator that always gives the same sequence for the same seed.
function makeRandom(seed) {
  return function random() {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How busy each weekday is compared to a normal day. Index 0 is Sunday.
const WEEKDAY_FACTOR = [1.6, 0.8, 0.85, 0.9, 1.0, 1.3, 1.7];

// When people come: [earliest minute of the day, latest minute, groups on a normal day]
const MEALS = [
  [12 * 60, 14 * 60 + 30, 10],
  [19 * 60, 21 * 60 + 45, 14],
];

// Some dishes sell far more than others. Anything not listed has weight 2.
const POPULARITY = {
  'Chicken Dum Biryani': 16, 'Mutton Biryani': 8, 'Veg Biryani': 7, 'Andhra Chicken Fry': 6,
  'Butter Chicken': 12, 'Butter Naan': 16, 'Dal Makhani': 10, 'Paneer Tikka': 8,
  'Masala Dosa': 16, 'Idli': 10, 'Filter Coffee': 12, 'South Indian Thali': 9,
};

function pickDish(random, menu) {
  const weights = menu.map((m) => POPULARITY[m.name] ?? 2);
  let r = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < menu.length; i++) {
    r -= weights[i];
    if (r < 0) return menu[i];
  }
  return menu.at(-1);
}

function buildHistory({ restaurants, menuItems, users, nextId }) {
  const queueEntries = [];
  const orders = [];
  const random = makeRandom(2026);
  const minutes = (date, m) => new Date(date.getTime() + m * 60000);

  for (let daysAgo = DAYS; daysAgo >= 1; daysAgo--) {
    const day = dayFromToday(-daysAgo);
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    const midnight = toDate(day, '00:00');

    for (const restaurant of restaurants) {
      const menu = menuItems.filter((m) => m.restaurant.equals(restaurant._id));

      for (const [from, to, normalGroups] of MEALS) {
        const noise = 0.85 + random() * 0.3; // plus or minus 15%
        const groups = Math.round(normalGroups * WEEKDAY_FACTOR[weekday] * noise);

        for (let g = 0; g < groups; g++) {
          const partySize = [2, 2, 2, 3, 4, 4, 5, 6][Math.floor(random() * 8)];
          const seatedAt = minutes(midnight, from + Math.floor(random() * (to - from)));
          const wait = 5 + Math.floor(random() * 25);
          const user = users[Math.floor(random() * users.length)];
          const entry = {
            _id: nextId(),
            user: user._id,
            restaurant: restaurant._id,
            partySize,
            status: 'left',
            joinedAt: minutes(seatedAt, -wait),
            calledAt: minutes(seatedAt, -3),
            seatedAt,
          };
          queueEntries.push(entry);

          // Roughly one dish per guest.
          const quantities = new Map();
          for (let p = 0; p < partySize; p++) {
            const dish = pickDish(random, menu);
            quantities.set(dish._id, (quantities.get(dish._id) ?? 0) + 1);
          }
          orders.push({
            _id: nextId(),
            user: user._id,
            restaurant: restaurant._id,
            queueEntry: entry._id,
            items: [...quantities].map(([menuItem, quantity]) => ({ menuItem, quantity })),
            status: 'served',
          });
        }
      }
    }
  }
  return { queueEntries, orders };
}

// Prep logs for the same 60 days. "Sold" is counted from the past orders above,
// and "prepared" is what a kitchen working by gut feeling might have cooked:
// usually too much, sometimes exactly enough to sell out.
function buildPrepLogs({ history, menuItems, nextId }) {
  const random = makeRandom(606);
  const seatedAt = new Map(history.queueEntries.map((e) => [e._id.toString(), e.seatedAt]));

  const sold = new Map(); // "day|slot|dish id" -> portions
  for (const order of history.orders) {
    const time = seatedAt.get(order.queueEntry.toString());
    const day = new Date(time.getTime()).toLocaleDateString('en-CA', { timeZone: env.utcOffset });
    for (const item of order.items) {
      const key = `${day}|${slotOf(time)}|${item.menuItem}`;
      sold.set(key, (sold.get(key) ?? 0) + item.quantity);
    }
  }

  const logs = [];
  for (let daysAgo = DAYS; daysAgo >= 1; daysAgo--) {
    const date = dayFromToday(-daysAgo);
    for (const slot of ['lunch', 'dinner']) {
      for (const dish of menuItems) {
        const count = sold.get(`${date}|${slot}|${dish._id}`) ?? 0;
        const soldOut = random() < 0.15;
        const extra = soldOut ? 0 : Math.ceil(count * (0.1 + random() * 0.4)) + Math.floor(random() * 3);
        logs.push({
          _id: nextId(),
          restaurant: dish.restaurant,
          date,
          slot,
          menuItem: dish._id,
          prepared: count + extra,
          sold: count,
          wasted: extra,
        });
      }
    }
  }
  return logs;
}

module.exports = { buildHistory, buildPrepLogs, DAYS };
