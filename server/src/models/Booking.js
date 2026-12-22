const { Schema, model } = require('mongoose');

const bookingSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  table: { type: Schema.Types.ObjectId, ref: 'Table', required: true },
  partySize: { type: Number, required: true, min: 1 },
  startTime: { type: Date, required: true },
  endTime: {
    type: Date,
    required: true,
    validate: {
      validator(value) {
        return !this.startTime || value > this.startTime;
      },
      message: 'endTime must be after startTime',
    },
  },
  status: {
    type: String,
    enum: ['confirmed', 'seated', 'completed', 'cancelled', 'no_show'],
    default: 'confirmed',
  },
  // Internal: the 15-minute time blocks this booking holds on its table.
  // Only present while the booking holds the table (it is removed on cancel).
  blocks: { type: [Number], default: undefined, select: false },
});

// THE double-booking protection. MongoDB makes one index entry per block, and
// "unique" means no two bookings can hold the same table in the same block,
// even if their requests arrive in the same millisecond.
bookingSchema.index(
  { table: 1, blocks: 1 },
  { unique: true, partialFilterExpression: { blocks: { $exists: true } } }
);

// Speeds up "is this table busy around this time?" (used in Milestone 3).
bookingSchema.index({ table: 1, startTime: 1, endTime: 1 });
bookingSchema.index({ restaurant: 1, startTime: 1 });

module.exports = model('Booking', bookingSchema);
