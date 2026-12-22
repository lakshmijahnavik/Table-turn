// Groups guests and pre-ordered dishes into 90-minute kitchen time slots.
// No database code here: plain data in, plain data out.
const env = require('../config/env');

const MINUTE = 60 * 1000;
const WINDOW = 90;
const ANCHOR = 12 * 60 + 30; // one slot starts at 12:30, the others line up with it

function clock(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  const hour = Math.floor(m / 60);
  const text = `${hour % 12 || 12}:${String(m % 60).padStart(2, '0')}`;
  return `${text} ${hour < 12 ? 'AM' : 'PM'}`;
}

// Which slot a moment falls in, as "minutes after midnight" of the slot's start.
function windowStart(date, dayStart) {
  const minutes = Math.floor((date - dayStart) / MINUTE);
  const start = ANCHOR + Math.floor((minutes - ANCHOR) / WINDOW) * WINDOW;
  return Math.max(0, start); // the first slot of the day is cut off at midnight
}

// visits: [{ name, partySize, time, where, order }]   (order may be null)
// dishNames: Map of menu item id -> dish name
function summarise(visits, dishNames) {
  const tickets = [];
  const dishes = new Map();
  let guests = 0;

  for (const visit of visits) {
    guests += visit.partySize;
    if (!visit.order) continue;

    const items = visit.order.items.map((i) => ({
      name: dishNames.get(i.menuItem.toString()) ?? 'Removed dish',
      quantity: i.quantity,
    }));
    for (const item of items) dishes.set(item.name, (dishes.get(item.name) ?? 0) + item.quantity);
    tickets.push({
      id: visit.order._id,
      status: visit.order.status,
      name: visit.name,
      where: visit.where,
      partySize: visit.partySize,
      items,
    });
  }

  return {
    groups: visits.length,
    guests,
    dishes: [...dishes]
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name)),
    tickets,
  };
}

function groupIntoSlots(visits, dishNames, dayStart) {
  const byStart = new Map();
  for (const visit of visits) {
    const start = windowStart(visit.time, dayStart);
    if (!byStart.has(start)) byStart.set(start, []);
    byStart.get(start).push(visit);
  }
  return [...byStart]
    .sort(([a], [b]) => a - b)
    .map(([start, list]) => {
      const end = start === 0 ? (ANCHOR % WINDOW) : start + WINDOW;
      list.sort((a, b) => a.time - b.time);
      return { label: `${clock(start)} to ${clock(end)}`, ...summarise(list, dishNames) };
    });
}

module.exports = { windowStart, summarise, groupIntoSlots };
