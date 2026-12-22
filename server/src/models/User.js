const { Schema, model } = require('mongoose');

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false }, // hidden from queries by default
  role: { type: String, enum: ['customer', 'owner', 'admin'], default: 'customer' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = model('User', userSchema);
