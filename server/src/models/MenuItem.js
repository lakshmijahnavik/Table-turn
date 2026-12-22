const { Schema, model } = require('mongoose');

const menuItemSchema = new Schema({
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 }, // in rupees
  category: { type: String, required: true, trim: true },
  isVeg: { type: Boolean, required: true },
  isAvailable: { type: Boolean, default: true },
});

module.exports = model('MenuItem', menuItemSchema);
