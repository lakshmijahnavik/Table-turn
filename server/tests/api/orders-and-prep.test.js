const h = require('../helpers');
const Order = require('../../src/models/Order');
const PrepLog = require('../../src/models/PrepLog');

let place, customer, path, date;
beforeAll(h.connect);
beforeEach(async () => {
  await h.reset();
  place = await h.makeRestaurant();
  customer = await h.makeUser();
  const booking = await h.book(customer, place);
  path = `/api/orders/booking/${booking.body.booking._id}`;
  date = h.dayFromToday(3);
});
afterAll(h.disconnect);

const save = (quantity = 2, dish = place.dishes[0]) =>
  h.api().put(path).set(customer.auth).send({ items: [{ menuItem: dish.id, quantity }] });

describe('pre-orders', () => {
  test('saving twice replaces the order and does not duplicate it', async () => {
    await save(2);
    expect((await save(3)).body.order.items[0].quantity).toBe(3);
    expect(await Order.countDocuments()).toBe(1);
  });

  test("a dish from another restaurant's menu is refused", async () => {
    const other = await h.makeRestaurant();
    expect((await save(1, other.dishes[0])).status).toBe(400);
  });

  test('once cooking has started it cannot be changed or cancelled', async () => {
    await save();
    await Order.updateOne({}, { status: 'preparing' });
    expect((await save(5)).status).toBe(409);
    expect((await h.api().delete(path).set(customer.auth)).status).toBe(409);
  });

  test('status can only move placed -> preparing -> served', async () => {
    await save();
    const url = `/api/orders/${(await Order.findOne()).id}/status`;
    const set = (status) => h.api().patch(url).set(place.owner.auth).send({ status });
    expect((await set('served')).status).toBe(409);
    expect((await set('preparing')).status).toBe(200);
    expect((await set('served')).status).toBe(200);
  });

  test('the kitchen summary counts the dishes', async () => {
    await save(3);
    const res = await h.api().get('/api/prep/summary').query({ date }).set(place.owner.auth);
    expect(res.body.slots[0].dishes).toEqual([{ name: 'Biryani', quantity: 3 }]);
  });
});

describe('prep logs, waste and forecast', () => {
  const log = (prepared, sold, day = h.dayFromToday(-1)) =>
    h.api().put('/api/prep/logs').set(place.owner.auth)
      .send({ date: day, slot: 'lunch', rows: [{ menuItem: place.dishes[0].id, prepared, sold }] });

  test('wasted is calculated by the server', async () => {
    expect((await log(30, 22)).status).toBe(200);
    expect((await PrepLog.findOne()).wasted).toBe(8);
  });

  test('sold cannot exceed prepared', async () => {
    expect((await log(5, 6)).status).toBe(400);
  });

  test('a future day cannot be logged', async () => {
    expect((await log(5, 3, h.dayFromToday(1))).status).toBe(400);
  });

  test('the waste report adds up', async () => {
    await log(30, 22);
    const res = await h.api().get('/api/prep/waste').set(place.owner.auth);
    expect(res.body.totals).toMatchObject({ prepared: 30, sold: 22, wasted: 8, wastedValue: 2000 });
  });

  test('a pre-order raises the suggested prep for that day and meal', async () => {
    await save(12);
    const res = await h.api().get('/api/prep/forecast').query({ date, slot: 'lunch' }).set(place.owner.auth);
    expect(res.body.items.find((i) => i.name === 'Biryani').suggested).toBe(12);
  });
});
