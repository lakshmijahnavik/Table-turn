const { Schema, model } = require('mongoose');

const orderItemSchema = new Schema(
  {
    menuItem: { type: Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  // An order belongs to a booking OR a queue entry, never both (checked below).
  booking: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
  queueEntry: { type: Schema.Types.ObjectId, ref: 'QueueEntry', default: null },
  items: {
    type: [orderItemSchema],
    validate: [(items) => items.length > 0, 'An order needs at least one item'],
  },
  status: {
    type: String,
    enum: ['placed', 'preparing', 'served', 'cancelled'],
    default: 'placed',
  },
});

// At most one pre-order per booking and per queue entry.
orderSchema.index({ booking: 1 }, { unique: true, partialFilterExpression: { booking: { $type: 'objectId' } } });
orderSchema.index({ queueEntry: 1 }, { unique: true, partialFilterExpression: { queueEntry: { $type: 'objectId' } } });

orderSchema.pre('validate', function () {
  if (Boolean(this.booking) === Boolean(this.queueEntry)) {
    this.invalidate('booking', 'An order needs exactly one of booking or queueEntry');
  }
});

module.exports = model('Order', orderSchema);
