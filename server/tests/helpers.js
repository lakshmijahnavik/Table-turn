// Shared setup for the API tests: connect, wipe, and create users and restaurants quickly.
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Restaurant = require('../src/models/Restaurant');
const Table = require('../src/models/Table');
const MenuItem = require('../src/models/MenuItem');
require('../src/models/Booking');
require('../src/models/QueueEntry');
require('../src/models/Order');
require('../src/models/PrepLog');
const { signToken } = require('../src/utils/token');
const { dayFromToday } = require('../src/utils/slots');

jest.spyOn(console, 'log').mockImplementation(() => {}); // keep "emails" out of the test output

async function connect() {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  // These tests delete data, so refuse to run against anything but a test database.
  if (!mongoose.connection.name.endsWith('_test')) {
    throw new Error(`Refusing to run tests on "${mongoose.connection.name}". The name must end in _test`);
  }
  await mongoose.connection.dropDatabase();
  // Indexes matter here: several tests prove that a unique index does its job.
  for (const name of mongoose.modelNames()) await mongoose.model(name).createIndexes();
}

async function reset() {
  for (const name of mongoose.modelNames()) await mongoose.model(name).deleteMany({});
}

const disconnect = () => mongoose.disconnect();

let counter = 0;
async function makeUser(role = 'customer') {
  counter += 1;
  const user = await User.create({
    name: `${role} ${counter}`,
    email: `${role}${counter}@example.test`,
    passwordHash: 'not-used-in-these-tests',
    role,
  });
  return { user, auth: { Authorization: `Bearer ${signToken(user)}` } };
}

// An approved restaurant with one owner, the given tables and two dishes.
async function makeRestaurant({ capacities = [4] } = {}) {
  const owner = await makeUser('owner');
  const restaurant = await Restaurant.create({
    owner: owner.user._id,
    name: 'Test Kitchen',
    address: '1 Test Road',
    city: 'Vijayawada',
    cuisine: 'Andhra',
    openingHours: { open: '10:00', close: '23:00' },
    avgDiningMinutes: 60,
    isApproved: true,
  });
  const tables = await Table.insertMany(
    capacities.map((capacity, i) => ({ restaurant: restaurant._id, label: `T${i + 1}`, capacity }))
  );
  const dishes = await MenuItem.insertMany([
    { restaurant: restaurant._id, name: 'Biryani', price: 250, category: 'Mains', isVeg: false },
    { restaurant: restaurant._id, name: 'Buttermilk', price: 50, category: 'Drinks', isVeg: true },
  ]);
  return { owner, restaurant, tables, dishes, id: restaurant.id };
}

const api = () => request(app);

function book(customer, place, { time = '13:00', partySize = 2, days = 3 } = {}) {
  return api()
    .post('/api/bookings')
    .set(customer.auth)
    .send({ restaurant: place.id, date: dayFromToday(days), time, partySize });
}

module.exports = { api, book, connect, reset, disconnect, makeUser, makeRestaurant, dayFromToday };
