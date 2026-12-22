const { Schema, model } = require('mongoose');

const tableSchema = new Schema({
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
  label: { type: String, required: true, trim: true },
  capacity: { type: Number, required: true, min: 1 },
  isActive: { type: Boolean, default: true },
});

// One restaurant cannot have two tables called "T1", but two restaurants can.
tableSchema.index({ restaurant: 1, label: 1 }, { unique: true });

module.exports = model('Table', tableSchema);
