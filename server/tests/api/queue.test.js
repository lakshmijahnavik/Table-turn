const h = require('../helpers');
const QueueEntry = require('../../src/models/QueueEntry');
const { expireNoShows } = require('../../src/jobs/expireNoShows');

let place, customer;
beforeAll(h.connect);
beforeEach(async () => {
  await h.reset();
  place = await h.makeRestaurant();
  customer = await h.makeUser();
});
afterAll(h.disconnect);

const join = (who = customer) => h.api().post('/api/queue').set(who.auth).send({ restaurant: place.id, partySize: 2 });
const callNext = () => h.api().post('/api/queue/call-next').set(place.owner.auth);
const act = (id, action, who = place.owner) => h.api().patch(`/api/queue/${id}/${action}`).set(who.auth);

test('join, get called, get seated, finish', async () => {
  const id = (await join()).body.id;
  expect((await h.api().get('/api/queue/mine').set(customer.auth)).body.entry).toMatchObject({ status: 'waiting', position: 1 });
  expect((await callNext()).status).toBe(200);
  expect((await act(id, 'seat')).body.status).toBe('seated');
  expect((await act(id, 'finish')).body.status).toBe('left');
});

test('one person sending ten join requests at once gets one place', async () => {
  const results = await Promise.all(Array.from({ length: 10 }, () => join()));
  expect(results.filter((r) => r.status === 201)).toHaveLength(1);
  expect(await QueueEntry.countDocuments()).toBe(1);
});

test('one free table is never given to two groups, even with simultaneous clicks', async () => {
  for (let i = 0; i < 5; i++) await join(await h.makeUser());
  const results = await Promise.all(Array.from({ length: 5 }, callNext));
  expect(results.filter((r) => r.status === 200)).toHaveLength(1);
  expect(await QueueEntry.countDocuments({ status: 'called' })).toBe(1);
});

test('a waiting group cannot be seated before it is called', async () => {
  const id = (await join()).body.id;
  expect((await act(id, 'seat')).status).toBe(409);
});

test('skip sends a group to the back of the line', async () => {
  const first = (await join()).body.id;
  await join(await h.makeUser());
  await act(first, 'skip');
  expect((await h.api().get('/api/queue/mine').set(customer.auth)).body.entry.position).toBe(2);
});

test.each(['seat', 'skip', 'no-show', 'finish'])('another restaurant cannot %s this group', async (action) => {
  const id = (await join()).body.id;
  const other = await h.makeRestaurant();
  expect((await act(id, action, other.owner)).status).toBe(404);
});

test('a customer cannot use the staff console', async () => {
  expect((await h.api().get('/api/queue/staff').set(customer.auth)).status).toBe(403);
});

describe('no-show job', () => {
  const calledMinutesAgo = async (minutes) => {
    const id = (await join()).body.id;
    await callNext();
    await QueueEntry.updateOne({ _id: id }, { calledAt: new Date(Date.now() - minutes * 60000) });
    return id;
  };

  test('expires a group called 11 minutes ago and frees its table', async () => {
    const id = await calledMinutesAgo(11);
    await expireNoShows();
    const entry = await QueueEntry.findById(id).lean();
    expect(entry.status).toBe('no_show');
    expect(entry.table).toBeUndefined();
  });

  test('leaves a group called 9 minutes ago alone', async () => {
    const id = await calledMinutesAgo(9);
    await expireNoShows();
    expect((await QueueEntry.findById(id)).status).toBe('called');
  });
});
