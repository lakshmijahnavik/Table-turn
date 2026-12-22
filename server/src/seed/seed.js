// Clears the database and fills it with the same sample data every time.
// Run with: npm run seed
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
// Don't build indexes automatically here: an index may have changed since an
// older milestone. We update them ourselves with syncIndexes() below.
mongoose.set('autoIndex', false);
const env = require('../config/env');
const connectDB = require('../config/db');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Table = require('../models/Table');
const MenuItem = require('../models/MenuItem');
const Booking = require('../models/Booking');
const QueueEntry = require('../models/QueueEntry');
const Order = require('../models/Order');
const PrepLog = require('../models/PrepLog');
const { toDate, dayFromToday, blocksFor } = require('../utils/slots');
const data = require('./data');
const { buildHistory, buildPrepLogs, DAYS } = require('./history');

const models = [User, Restaurant, Table, MenuItem, Booking, QueueEntry, Order, PrepLog];

// Predictable ids (000...001, 000...002, ...) so records keep their id between seeds.
let counter = 0;
const nextId = () => new mongoose.Types.ObjectId((++counter).toString(16).padStart(24, '0'));

async function seed() {
  if (env.nodeEnv === 'production') {
    throw new Error('Refusing to seed: NODE_ENV is production and seeding deletes all data.');
  }

  const isLocal = /^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(env.mongoUri);
  if (!isLocal && process.env.ALLOW_REMOTE_SEED !== 'yes') {
    throw new Error(
      'Refusing to seed: MONGO_URI is not a local database and seeding deletes all data. ' +
        'If this is a new, empty demo database, set ALLOW_REMOTE_SEED=yes for this one command.'
    );
  }
  if (!isLocal && !process.env.SEED_PASSWORD) {
    throw new Error('Set SEED_PASSWORD too: a database on the internet must not use password123.');
  }
  const password = process.env.SEED_PASSWORD || data.DEV_PASSWORD;

  await connectDB();

  for (const Model of models) {
    await Model.init(); // make sure the collection exists
    await Model.deleteMany({});
    await Model.syncIndexes(); // update indexes that changed since an older milestone
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const makeUser = (name, email, role) => ({ _id: nextId(), name, email, passwordHash, role });

  const admin = makeUser('Admin', 'admin@tableturn.test', 'admin');
  const owners = data.restaurants.map((r, i) =>
    makeUser(r.ownerName, `owner${i + 1}@tableturn.test`, 'owner')
  );
  const customers = data.customerNames.map((name, i) =>
    makeUser(name, `customer${i + 1}@tableturn.test`, 'customer')
  );
  await User.insertMany([admin, ...owners, ...customers]);

  const restaurants = [];
  const tables = [];
  const menuItems = [];

  data.restaurants.forEach((r, i) => {
    const restaurant = {
      _id: nextId(),
      owner: owners[i]._id,
      name: r.name,
      address: r.address,
      city: data.city,
      cuisine: r.cuisine,
      openingHours: r.openingHours,
      avgDiningMinutes: r.avgDiningMinutes,
      isApproved: true,
    };
    restaurants.push(restaurant);

    r.tableCapacities.forEach((capacity, t) => {
      tables.push({ _id: nextId(), restaurant: restaurant._id, label: `T${t + 1}`, capacity });
    });

    r.menu.forEach(([name, price, category, isVeg]) => {
      menuItems.push({ _id: nextId(), restaurant: restaurant._id, name, price, category, isVeg });
    });
  });

  await Restaurant.insertMany(restaurants);
  await Table.insertMany(tables);
  await MenuItem.insertMany(menuItems);

  // 5 bookings per restaurant per day, for today and the next 3 days.
  // Each uses a different table, so none of them overlap.
  const times = ['12:30', '13:30', '19:00', '19:30', '20:30'];
  const bookings = [];

  restaurants.forEach((restaurant, r) => {
    const own = tables.filter((t) => t.restaurant.equals(restaurant._id));
    for (let day = 0; day <= 3; day++) {
      times.forEach((time, k) => {
        const table = own[(k + day + 3) % own.length]; // +3 leaves T1-T3 unbooked today, for the queue demo
        const startTime = toDate(dayFromToday(day), time);
        const endTime = new Date(startTime.getTime() + restaurant.avgDiningMinutes * 60000);
        bookings.push({
          _id: nextId(),
          user: customers[(r * 3 + day + k) % customers.length]._id,
          restaurant: restaurant._id,
          table: table._id,
          partySize: Math.max(1, table.capacity - (k % 2)),
          startTime,
          endTime,
          blocks: blocksFor(startTime, endTime),
          status: 'confirmed',
        });
      });
    }
  });
  await Booking.insertMany(bookings);

  // A busy moment at the first restaurant (Krishna Spice House):
  // every table has a group eating, and 5 groups are waiting outside.
  const minutesAgo = (m) => new Date(Date.now() - m * 60000);
  const busyPlace = restaurants[0];
  const busyTables = tables.filter((t) => t.restaurant.equals(busyPlace._id));
  const seatedFor = [55, 25, 45, 10, 35, 50, 20, 40]; // minutes each table has been eating

  const queue = busyTables.map((table, i) => ({
    _id: nextId(),
    user: customers[6 + (i % 4)]._id,
    restaurant: busyPlace._id,
    partySize: table.capacity,
    status: 'seated',
    table: table._id,
    joinedAt: minutesAgo(seatedFor[i] + 15),
    calledAt: minutesAgo(seatedFor[i] + 3),
    seatedAt: minutesAgo(seatedFor[i]),
  }));

  [2, 4, 2, 6, 3].forEach((partySize, i) => {
    queue.push({
      _id: nextId(),
      user: customers[i + 1]._id, // customer2 to customer6; customer1 is free to join
      restaurant: busyPlace._id,
      partySize,
      status: 'waiting',
      inQueue: true,
      joinedAt: minutesAgo(20 - i * 4),
    });
  });
  await QueueEntry.insertMany(queue);

  // Pre-orders for most of the upcoming bookings, so the kitchen screen has something to show.
  const menuOf = (restaurantId) => menuItems.filter((m) => m.restaurant.equals(restaurantId));
  const preorders = bookings
    .filter((b, i) => i % 5 !== 4)
    .map((b) => {
      const menu = menuOf(b.restaurant);
      const main = Math.ceil(b.partySize * 0.75);
      const items = [{ menuItem: menu[1]._id, quantity: main }];
      if (b.partySize > main) items.push({ menuItem: menu[4]._id, quantity: b.partySize - main });
      return { _id: nextId(), user: b.user, restaurant: b.restaurant, booking: b._id, items };
    });
  // ...and one for the first group waiting in the queue.
  const firstWaiting = queue.find((e) => e.status === 'waiting');
  preorders.push({
    _id: nextId(),
    user: firstWaiting.user,
    restaurant: busyPlace._id,
    queueEntry: firstWaiting._id,
    items: [{ menuItem: menuOf(busyPlace._id)[1]._id, quantity: 2 }],
  });
  await Order.insertMany(preorders);

  // The past 60 days. History belongs to customer7 to customer10.
  const history = buildHistory({ restaurants, menuItems, users: customers.slice(6), nextId });
  await QueueEntry.insertMany(history.queueEntries);
  await Order.insertMany(history.orders);
  await PrepLog.insertMany(buildPrepLogs({ history, menuItems, nextId }));
  console.log(`Created ${DAYS} days of history: ${history.orders.length} past orders and their prep logs`);

  console.log('Seed complete:');
  for (const Model of models) {
    console.log(`  ${Model.modelName.padEnd(10)} ${await Model.countDocuments()}`);
  }
  console.log(`\nAll accounts use the password: ${password}`);
  console.log('Try: admin@tableturn.test, owner1@tableturn.test, customer1@tableturn.test');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
