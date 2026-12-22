const h = require('../helpers');

let place, other;
beforeAll(h.connect);
beforeEach(async () => {
  await h.reset();
  place = await h.makeRestaurant();
  other = await h.makeRestaurant();
});
afterAll(h.disconnect);

describe('visibility and approval', () => {
  test('an unapproved restaurant and its menu are hidden', async () => {
    await place.restaurant.updateOne({ isApproved: false });
    expect((await h.api().get(`/api/restaurants/${place.id}`)).status).toBe(404);
    expect((await h.api().get(`/api/menu/restaurant/${place.id}`)).status).toBe(404);
  });

  test('an owner cannot approve their own restaurant', async () => {
    await place.restaurant.updateOne({ isApproved: false });
    const res = await h.api().patch('/api/restaurants/mine').set(place.owner.auth)
      .send({ isApproved: true, city: 'Guntur' });
    expect(res.body.restaurant.isApproved).toBe(false);
  });

  test('an admin can', async () => {
    const admin = await h.makeUser('admin');
    const res = await h.api().patch(`/api/restaurants/${place.id}/approval`).set(admin.auth).send({ isApproved: true });
    expect(res.status).toBe(200);
  });

  test('the public response does not include the owner id', async () => {
    const res = await h.api().get(`/api/restaurants/${place.id}`);
    expect(res.body.restaurant.owner).toBeUndefined();
  });

  test('search treats regex characters as plain text', async () => {
    const res = await h.api().get('/api/restaurants').query({ search: '((.*' });
    expect(res.status).toBe(200);
    expect(res.body.restaurants).toEqual([]);
  });
});

describe('tables', () => {
  test('labels are unique within a restaurant', async () => {
    const res = await h.api().post('/api/tables').set(place.owner.auth).send({ label: 'T1', capacity: 2 });
    expect(res.status).toBe(409);
  });

  test('another owner cannot edit or delete them', async () => {
    const url = `/api/tables/${place.tables[0].id}`;
    expect((await h.api().patch(url).set(other.owner.auth).send({ capacity: 1 })).status).toBe(404);
    expect((await h.api().delete(url).set(other.owner.auth)).status).toBe(404);
  });

  test('a table with bookings cannot be deleted', async () => {
    await h.book(await h.makeUser(), place);
    expect((await h.api().delete(`/api/tables/${place.tables[0].id}`).set(place.owner.auth)).status).toBe(409);
  });

  test('a table cannot shrink below a group that has already booked it', async () => {
    expect((await h.book(await h.makeUser(), place, { partySize: 4 })).status).toBe(201);
    const res = await h.api().patch(`/api/tables/${place.tables[0].id}`).set(place.owner.auth).send({ capacity: 2 });
    expect(res.status).toBe(409);
  });

  test('a table with upcoming bookings cannot be deactivated', async () => {
    expect((await h.book(await h.makeUser(), place)).status).toBe(201);
    const res = await h.api().patch(`/api/tables/${place.tables[0].id}`).set(place.owner.auth).send({ isActive: false });
    expect(res.status).toBe(409);
  });

  test('a table with no bookings can be resized and deactivated', async () => {
    const res = await h.api().patch(`/api/tables/${place.tables[0].id}`).set(place.owner.auth)
      .send({ capacity: 2, isActive: false });
    expect(res.status).toBe(200);
  });
});

describe('menu', () => {
  test('unavailable dishes are hidden from customers', async () => {
    await place.dishes[0].updateOne({ isAvailable: false });
    const res = await h.api().get(`/api/menu/restaurant/${place.id}`);
    expect(res.body.items.map((d) => d.name)).toEqual(['Buttermilk']);
  });

  test('another owner cannot edit or delete them', async () => {
    const url = `/api/menu/${place.dishes[0].id}`;
    expect((await h.api().patch(url).set(other.owner.auth).send({ price: 1 })).status).toBe(404);
    expect((await h.api().delete(url).set(other.owner.auth)).status).toBe(404);
  });
});
