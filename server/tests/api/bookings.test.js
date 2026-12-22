const h = require('../helpers');
const Booking = require('../../src/models/Booking');
const Order = require('../../src/models/Order');

let place, customer;
beforeAll(h.connect);
beforeEach(async () => {
  await h.reset();
  place = await h.makeRestaurant();
  customer = await h.makeUser();
});
afterAll(h.disconnect);

describe('double booking', () => {
  test.each(['13:00', '12:30', '13:30'])('a second booking at %s overlaps 13:00 and is refused', async (time) => {
    expect((await h.book(customer, place)).status).toBe(201);
    expect((await h.book(await h.makeUser(), place, { time })).status).toBe(409);
  });

  test.each(['12:00', '14:00'])('a back-to-back booking at %s is allowed', async (time) => {
    expect((await h.book(customer, place)).status).toBe(201);
    expect((await h.book(await h.makeUser(), place, { time })).status).toBe(201);
  });

  test('ten people booking the last table at once: exactly one wins', async () => {
    const people = await Promise.all(Array.from({ length: 10 }, () => h.makeUser()));
    const results = await Promise.all(people.map((p) => h.book(p, place)));
    expect(results.map((r) => r.status).sort()).toEqual([201, ...Array(9).fill(409)]);
    expect(await Booking.countDocuments()).toBe(1);
  });
});

test('the smallest table that fits is chosen', async () => {
  place = await h.makeRestaurant({ capacities: [8, 2, 4] });
  const res = await h.book(customer, place, { partySize: 2 });
  const chosen = place.tables.find((t) => t.id === res.body.booking.table);
  expect(chosen.capacity).toBe(2);
});

test.each([
  ['a day in the past', { days: -1 }],
  ['a day too far ahead', { days: 45 }],
  ['a time the restaurant is closed', { time: '03:00' }],
  ['a party of zero', { partySize: 0 }],
])('%s is rejected', async (_, options) => {
  expect((await h.book(customer, place, options)).status).toBe(400);
});

describe('cancel and reschedule', () => {
  let id;
  const url = () => `/api/bookings/${id}`;
  const move = (time) =>
    h.api().patch(url()).set(customer.auth).send({ date: h.dayFromToday(3), time, partySize: 2 });

  beforeEach(async () => {
    id = (await h.book(customer, place)).body.booking._id;
  });

  test('cancelling frees the table', async () => {
    expect((await h.api().patch(`${url()}/cancel`).set(customer.auth)).status).toBe(200);
    expect((await h.book(await h.makeUser(), place)).status).toBe(201);
  });

  test('a failed reschedule leaves the old booking untouched', async () => {
    expect((await h.book(await h.makeUser(), place, { time: '19:00' })).status).toBe(201);
    const before = await Booking.findById(id).lean();
    expect((await move('19:00')).status).toBe(409);
    expect(await Booking.findById(id).lean()).toEqual(before);
  });

  test('a successful reschedule frees the old time', async () => {
    expect((await move('19:00')).status).toBe(200);
    expect((await h.book(await h.makeUser(), place)).status).toBe(201);
  });

  test('someone else cannot read, move or cancel it', async () => {
    const stranger = await h.makeUser();
    expect((await h.api().get(url()).set(stranger.auth)).status).toBe(404);
    expect((await h.api().patch(`${url()}/cancel`).set(stranger.auth)).status).toBe(404);
    const res = await h.api().patch(url()).set(stranger.auth).send({ date: h.dayFromToday(3), time: '19:00', partySize: 2 });
    expect(res.status).toBe(404);
  });

  test.each(['preparing', 'served'])('it cannot be moved once its pre-order is %s', async (status) => {
    await Order.create({
      user: customer.user._id, restaurant: place.id, booking: id, status,
      items: [{ menuItem: place.dishes[0]._id, quantity: 2 }],
    });
    expect((await move('19:00')).status).toBe(409);
  });

  test('it can be moved while its pre-order has not been started', async () => {
    await Order.create({
      user: customer.user._id, restaurant: place.id, booking: id,
      items: [{ menuItem: place.dishes[0]._id, quantity: 2 }],
    });
    expect((await move('19:00')).status).toBe(200);
  });
});
