// All the date and time maths for bookings lives here.
//
// Times are stored in MongoDB as normal Dates (UTC). "7:30 PM" only means something
// once you know the timezone, so we convert using the restaurants' UTC offset.
// Servers in the cloud usually run on UTC, so we never use the computer's timezone.
const env = require('../config/env');

const MINUTE = 60 * 1000;
const BLOCK = 15 * MINUTE; // a table is reserved in 15-minute blocks
const SLOT_EVERY = 30 * MINUTE; // we offer a start time every 30 minutes

function offsetMs() {
  const [, sign, hh, mm] = env.utcOffset.match(/^([+-])(\d{2}):(\d{2})$/);
  return (sign === '-' ? -1 : 1) * (Number(hh) * 60 + Number(mm)) * MINUTE;
}

// ('2026-12-20', '19:30') -> the Date when it is 19:30 at the restaurant
function toDate(day, time) {
  return new Date(`${day}T${time}:00${env.utcOffset}`);
}

// A Date -> "19:30" as read on a clock at the restaurant
function toClock(date) {
  return new Date(date.getTime() + offsetMs()).toISOString().slice(11, 16);
}

// The calendar day ("YYYY-MM-DD") at the restaurant, `plusDays` days from today
function dayFromToday(plusDays = 0) {
  return new Date(Date.now() + offsetMs() + plusDays * 24 * 60 * MINUTE).toISOString().slice(0, 10);
}

// Every start time a restaurant offers on a given day. A meal must finish by closing time.
function slotsForDay(restaurant, day) {
  const { open, close } = restaurant.openingHours;
  const opens = toDate(day, open).getTime();
  let closes = toDate(day, close).getTime();
  if (closes <= opens) closes += 24 * 60 * MINUTE; // e.g. open 18:00, close 01:00

  const duration = restaurant.avgDiningMinutes * MINUTE;
  const first = Math.ceil(opens / BLOCK) * BLOCK; // starts must line up with the blocks
  const slots = [];
  for (let t = first; t + duration <= closes; t += SLOT_EVERY) {
    const startTime = new Date(t);
    slots.push({ time: toClock(startTime), startTime, endTime: new Date(t + duration) });
  }
  return slots;
}

// The 15-minute blocks a booking touches, as whole numbers.
// 19:00 to 19:40 touches three blocks: 19:00, 19:15 and 19:30.
function blocksFor(startTime, endTime) {
  const blocks = [];
  for (let b = Math.floor(startTime.getTime() / BLOCK); b * BLOCK < endTime.getTime(); b++) {
    blocks.push(b);
  }
  return blocks;
}

// Which meal a moment belongs to, for prep logs: before 4 PM is lunch, the rest is dinner.
function slotOf(date) {
  return toClock(date) < '16:00' ? 'lunch' : 'dinner';
}

module.exports = { toDate, dayFromToday, slotOf, slotsForDay, blocksFor };
