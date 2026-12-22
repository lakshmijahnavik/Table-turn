// "Validation on every endpoint": send bad input to each endpoint that accepts input,
// and check that it is turned away with a 400 in our standard error format.
const h = require('../helpers');

const id = 'a'.repeat(24);
let as;
beforeAll(async () => {
  await h.connect();
  const place = await h.makeRestaurant();
  as = {
    guest: {},
    customer: (await h.makeUser()).auth,
    owner: place.owner.auth,
    admin: (await h.makeUser('admin')).auth,
  };
});
afterAll(h.disconnect);

const cases = [
  ['guest', 'post', '/api/auth/register', { email: 'nope' }],
  ['guest', 'post', '/api/auth/login', { email: { $gt: '' }, password: { $gt: '' } }],
  ['guest', 'get', '/api/restaurants?search=' + 'x'.repeat(200)],
  ['guest', 'get', '/api/restaurants/not-an-id'],
  ['owner', 'patch', '/api/restaurants/mine', { avgDiningMinutes: 'soon' }],
  ['admin', 'patch', `/api/restaurants/${id}/approval`, { isApproved: 'yes' }],
  ['owner', 'post', '/api/tables', { label: '', capacity: -1 }],
  ['owner', 'patch', `/api/tables/${id}`, {}],
  ['owner', 'delete', '/api/tables/not-an-id'],
  ['guest', 'get', '/api/menu/restaurant/not-an-id'],
  ['owner', 'post', '/api/menu', { name: 'X', price: 'free' }],
  ['owner', 'patch', `/api/menu/${id}`, { price: -1 }],
  ['owner', 'delete', '/api/menu/not-an-id'],
  ['guest', 'get', '/api/bookings/availability?date=tomorrow'],
  ['customer', 'post', '/api/bookings', { partySize: 'two' }],
  ['customer', 'get', '/api/bookings/not-an-id'],
  ['customer', 'patch', `/api/bookings/${id}`, { time: '25:99' }],
  ['customer', 'patch', '/api/bookings/not-an-id/cancel'],
  ['guest', 'get', '/api/queue/preview?partySize=many'],
  ['customer', 'post', '/api/queue', { restaurant: id, partySize: 0 }],
  ['customer', 'patch', '/api/queue/not-an-id/leave'],
  ['owner', 'patch', '/api/queue/not-an-id/seat'],
  ['owner', 'patch', '/api/queue/not-an-id/skip'],
  ['owner', 'patch', '/api/queue/not-an-id/no-show'],
  ['owner', 'patch', '/api/queue/not-an-id/finish'],
  ['customer', 'get', `/api/orders/takeaway/${id}`],
  ['customer', 'put', `/api/orders/booking/${id}`, { items: [] }],
  ['customer', 'delete', '/api/orders/queue/not-an-id'],
  ['owner', 'patch', `/api/orders/${id}/status`, { status: 'eaten' }],
  ['owner', 'get', '/api/prep/summary?date=someday'],
  ['owner', 'get', '/api/prep/logs?date=2026-12-01&slot=brunch'],
  ['owner', 'put', '/api/prep/logs', { rows: 'lots' }],
  ['owner', 'get', '/api/prep/waste?days=5'],
  ['owner', 'get', '/api/prep/forecast'],
];

test.each(cases)('%s %s %s', async (...[role, method, url, body]) => {
  let req = h.api()[method](url).set(as[role]);
  if (body) req = req.send(body);
  const res = await req;
  expect(res.status).toBe(400);
  expect(res.body.error).toEqual({ status: 400, message: expect.any(String), details: expect.any(Array) });
});
