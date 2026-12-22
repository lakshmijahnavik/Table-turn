const { Schema, model } = require('mongoose');

const count = { type: Number, required: true, min: 0, default: 0 };

const prepLogSchema = new Schema({
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  // A calendar day as "YYYY-MM-DD". A string avoids timezone bugs shifting the day.
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  slot: { type: String, required: true, enum: ['lunch', 'dinner'] },
  menuItem: { type: Schema.Types.ObjectId, ref: 'MenuItem', required: true },
  prepared: count,
  sold: count,
  wasted: count,
});

// One log line per dish, per slot, per day.
prepLogSchema.index({ restaurant: 1, date: 1, slot: 1, menuItem: 1 }, { unique: true });

module.exports = model('PrepLog', prepLogSchema);
