// Builds the Express app. It does not start the server (index.js does),
// which lets our tests import the app later without opening a port.
const express = require('express');
const helmet = require('helmet');
const authRoutes = require('./routes/auth.routes');
const restaurantRoutes = require('./routes/restaurant.routes');
const tableRoutes = require('./routes/table.routes');
const menuRoutes = require('./routes/menu.routes');
const bookingRoutes = require('./routes/booking.routes');
const queueRoutes = require('./routes/queue.routes');
const orderRoutes = require('./routes/order.routes');
const prepRoutes = require('./routes/prep.routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const writeLimiter = require('./middleware/writeLimiter');
const env = require('./config/env');

const app = express();

// Behind a host like Render, the visitor's IP arrives in a header set by the proxy.
if (env.trustProxy) app.set('trust proxy', env.trustProxy);

app.use(helmet());
app.use('/api', writeLimiter);
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/queue', queueRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/prep', prepRoutes);

// These two must stay last: unknown routes first, then all errors.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
