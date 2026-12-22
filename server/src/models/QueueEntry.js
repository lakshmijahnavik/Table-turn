const { Schema, model } = require('mongoose');

const queueEntrySchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  partySize: { type: Number, required: true, min: 1 },
  status: {
    type: String,
    enum: ['waiting', 'called', 'seated', 'left', 'no_show'],
    default: 'waiting',
  },
  joinedAt: { type: Date, default: Date.now },
  calledAt: { type: Date, default: null },
  seatedAt: { type: Date, default: null },
  // The table offered to (called) or used by (seated) this group.
  // Only present while they hold it, and removed when they give it up.
  table: { type: Schema.Types.ObjectId, ref: 'Table' },
  // Internal: present only while the group is waiting or called.
  inQueue: { type: Boolean },
});

// A person can be in only one queue at a time.
queueEntrySchema.index({ user: 1, inQueue: 1 }, { unique: true, partialFilterExpression: { inQueue: { $exists: true } } });
// A table can be held by only one group at a time, even if two staff click at once.
queueEntrySchema.index({ table: 1 }, { unique: true, partialFilterExpression: { table: { $exists: true } } });

// "Who is waiting at this restaurant, oldest first?"
queueEntrySchema.index({ restaurant: 1, status: 1, joinedAt: 1 });

module.exports = model('QueueEntry', queueEntrySchema);
