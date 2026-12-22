const { Schema, model } = require('mongoose');

const restaurantSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true }, // one restaurant per owner
  name: { type: String, required: true, trim: true },
  address: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  cuisine: { type: String, required: true, trim: true },
  // 24-hour "HH:mm" in the restaurant's local time
  openingHours: {
    open: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    close: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  },
  avgDiningMinutes: { type: Number, default: 60, min: 10 },
  isApproved: { type: Boolean, default: false },
});

module.exports = model('Restaurant', restaurantSchema);
