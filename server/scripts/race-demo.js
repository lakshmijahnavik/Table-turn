// Proof that double booking is impossible.
// 10 customers try to book the ONLY 8-seat table at Krishna Spice House,
// for the same date and time, all at the same moment. Exactly one must win.
//
// How to run: keep `npm run dev` running, then in another terminal: npm run demo:race
const { dayFromToday } = require('../src/utils/slots');

const API = `http://localhost:${process.env.PORT || 5050}/api`;

async function call(method, path, body, token) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

async function main() {
  const list = await call('GET', '/restaurants?search=Krishna');
  const restaurant = list.data.restaurants?.[0];
  if (!restaurant) throw new Error('Krishna Spice House not found. Run npm run seed first.');

  const tokens = [];
  for (let i = 1; i <= 10; i++) {
    const res = await call('POST', '/auth/login', { email: `customer${i}@tableturn.test`, password: 'password123' });
    if (res.status !== 200) throw new Error(`Login failed: ${res.data.error.message}`);
    tokens.push(res.data.token);
  }

  const request = { restaurant: restaurant._id, date: dayFromToday(10), time: '20:00', partySize: 8 };
  console.log(`10 customers booking a table for 8 on ${request.date} at ${request.time}, simultaneously...\n`);

  const results = await Promise.all(tokens.map((t) => call('POST', '/bookings', request, t)));
  results.forEach((r, i) => {
    console.log(`  customer${i + 1}: ${r.status} ${r.status === 201 ? 'got the table' : r.data.error.message}`);
  });

  const winners = results.filter((r) => r.status === 201).length;
  console.log(`\nBookings created: ${winners}`);
  console.log(winners === 1 ? 'PASS: no double booking.' : 'Unexpected. Is that slot already taken? Run npm run seed and try again.');

  // Cancel what we created, so the demo can be run again.
  for (let i = 0; i < results.length; i++) {
    if (results[i].status === 201) await call('PATCH', `/bookings/${results[i].data.booking._id}/cancel`, {}, tokens[i]);
  }
}

main().catch((err) => {
  console.error(err.cause?.code === 'ECONNREFUSED' ? 'Start the server first: npm run dev' : err.message);
  process.exitCode = 1;
});
