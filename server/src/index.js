// Entry point: connect to the database first, then start listening.
const env = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');
const { startNoShowJob } = require('./jobs/expireNoShows');

connectDB()
  .then(() => {
    startNoShowJob();
    app.listen(env.port, () => {
      console.log(`TableTurn API running at http://localhost:${env.port}`);
    });
  })
  .catch((err) => {
    console.error('Could not connect to MongoDB. Is it running?');
    console.error(err.message);
    process.exit(1);
  });
