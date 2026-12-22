// Every minute: anyone who was called but did not show up in time
// loses their turn, and their table becomes free for the next group.
const cron = require('node-cron');
const env = require('../config/env');
const QueueEntry = require('../models/QueueEntry');

async function expireNoShows() {
  const cutoff = new Date(Date.now() - env.noShowMinutes * 60 * 1000);
  const result = await QueueEntry.updateMany(
    { status: 'called', calledAt: { $lt: cutoff } },
    { $set: { status: 'no_show' }, $unset: { inQueue: 1, table: 1 } }
  );
  if (result.modifiedCount > 0) console.log(`Marked ${result.modifiedCount} queue entry(s) as no-show`);
}

function startNoShowJob() {
  // "* * * * *" is cron syntax for "every minute".
  cron.schedule('* * * * *', () => {
    expireNoShows().catch((err) => console.error('No-show job failed:', err.message));
  });
}

module.exports = { startNoShowJob, expireNoShows };
