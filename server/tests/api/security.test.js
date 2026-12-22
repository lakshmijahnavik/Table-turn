// Rate limits and the other production safety nets.
process.env.WRITE_LIMIT_PER_MINUTE = '30'; // must be set before the app is loaded
const { spawnSync } = require('child_process');
const path = require('path');
const h = require('../helpers');

beforeAll(h.connect);
afterAll(h.disconnect);

const login = () => h.api().post('/api/auth/login').send({ email: 'ghost@example.test', password: 'guess' });

test('the 21st failed login from one address is blocked', async () => {
  for (let i = 0; i < 20; i++) expect((await login()).status).toBe(401);
  const res = await login();
  expect(res.status).toBe(429);
  expect(res.body.error.message).toMatch(/15 minutes/);
});

test('writes are limited per minute, reads are not', async () => {
  for (let i = 21; i < 30; i++) await login();
  const blocked = await h.api().post('/api/bookings').send({});
  expect(blocked.status).toBe(429);
  expect(blocked.body.error.message).toMatch(/Wait a minute/);
  expect((await h.api().get('/api/health')).status).toBe(200);
});

test('security headers are set and Express does not advertise itself', async () => {
  const res = await h.api().get('/api/health');
  expect(res.headers['x-content-type-options']).toBe('nosniff');
  expect(res.headers['x-powered-by']).toBeUndefined();
});

describe('startup guards', () => {
  const server = path.join(__dirname, '..', '..');
  const run = (file, extra) =>
    spawnSync(process.execPath, [file], {
      cwd: server,
      encoding: 'utf8',
      timeout: 10000,
      env: { PATH: process.env.PATH, MONGO_URI: 'mongodb://example.invalid/x', JWT_SECRET: 'x'.repeat(48), ...extra },
    });

  test.each(['short', 'replace-this-with-a-long-random-string'])('production refuses JWT_SECRET "%s"', (secret) => {
    const out = run('src/config/env.js', { NODE_ENV: 'production', JWT_SECRET: secret });
    expect(out.status).toBe(1);
    expect(out.stderr).toMatch(/Refusing to start/);
  });

  test('seed refuses a database that is not on this computer', () => {
    const out = run('src/seed/seed.js', {});
    expect(out.status).toBe(1);
    expect(out.stderr).toMatch(/not a local database/);
  });

  test('a remote seed also needs its own password', () => {
    const out = run('src/seed/seed.js', { ALLOW_REMOTE_SEED: 'yes' });
    expect(out.status).toBe(1);
    expect(out.stderr).toMatch(/SEED_PASSWORD/);
  });
});
