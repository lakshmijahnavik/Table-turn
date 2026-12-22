const h = require('../helpers');

beforeAll(h.connect);
beforeEach(h.reset);
afterAll(h.disconnect);

const person = { name: 'Asha', email: 'asha@example.test', password: 'correct horse' };
const register = (body = {}) => h.api().post('/api/auth/register').send({ ...person, ...body });

test('register returns a token and never the password hash', async () => {
  const res = await register();
  expect(res.status).toBe(201);
  expect(res.body.token).toEqual(expect.any(String));
  expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|correct horse/);
});

test('login works with the right password', async () => {
  await register();
  const res = await h.api().post('/api/auth/login').send({ email: person.email, password: person.password });
  expect(res.status).toBe(200);
});

test('wrong password and unknown email give the identical response', async () => {
  await register();
  const wrong = await h.api().post('/api/auth/login').send({ email: person.email, password: 'nope' });
  const unknown = await h.api().post('/api/auth/login').send({ email: 'ghost@example.test', password: 'nope' });
  expect(wrong.status).toBe(401);
  expect(unknown.body).toEqual(wrong.body);
});

test('an email can be registered once, whatever its capitalisation', async () => {
  await register();
  expect((await register({ email: 'ASHA@example.test' })).status).toBe(409);
});

test('nobody can sign up as an admin', async () => {
  expect((await register({ role: 'admin' })).status).toBe(400);
});

test.each([
  ['missing token', {}],
  ['garbage token', { Authorization: 'Bearer nonsense' }],
  ['unsigned token', { Authorization: 'Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.' }],
])('%s is rejected', async (_, headers) => {
  expect((await h.api().get('/api/auth/me').set(headers)).status).toBe(401);
});

test('a token stops working when its user is deleted', async () => {
  const { user, auth } = await h.makeUser();
  await user.deleteOne();
  expect((await h.api().get('/api/auth/me').set(auth)).status).toBe(401);
});

test('only an admin can list users', async () => {
  const customer = await h.makeUser();
  const admin = await h.makeUser('admin');
  expect((await h.api().get('/api/auth/users').set(customer.auth)).status).toBe(403);
  expect((await h.api().get('/api/auth/users').set(admin.auth)).status).toBe(200);
});
