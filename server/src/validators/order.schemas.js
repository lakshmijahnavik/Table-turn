const { z, objectId } = require('./common.schemas');

const item = z.object({
  menuItem: objectId,
  quantity: z
    .number('Quantity must be a number')
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(50, 'Quantity cannot be over 50'),
});

module.exports = {
  saveOrderSchema: z.object({
    items: z
      .array(item)
      .min(1, 'Choose at least one dish')
      .max(40, 'That is too many different dishes')
      .refine((items) => new Set(items.map((i) => i.menuItem)).size === items.length, 'Each dish should appear once'),
  }),
  orderStatusSchema: z.object({ status: z.enum(['preparing', 'served']) }),
  // An order hangs off a booking or a queue entry: /api/orders/booking/:id or /api/orders/queue/:id
  targetParams: z.object({ kind: z.enum(['booking', 'queue']), id: objectId }),
  summarySchema: z.object({ date: z.iso.date('Pick a valid date').optional() }),
};
