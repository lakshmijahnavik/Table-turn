const { z, objectId } = require('./common.schemas');

const date = z.iso.date('Pick a valid date');
const slot = z.enum(['lunch', 'dinner'], 'Pick lunch or dinner');
const portions = z
  .number('Enter a number of portions')
  .int('Portions must be a whole number')
  .min(0, 'Portions cannot be negative')
  .max(10000, 'That is too many portions');

const row = z
  .object({ menuItem: objectId, prepared: portions, sold: portions })
  .refine((r) => r.sold <= r.prepared, { message: 'Sold cannot be more than prepared', path: ['sold'] });

module.exports = {
  daySlotSchema: z.object({ date, slot }),
  saveLogsSchema: z.object({
    date,
    slot,
    rows: z
      .array(row)
      .min(1, 'Fill in at least one dish')
      .max(300, 'That is too many dishes')
      .refine((rows) => new Set(rows.map((r) => r.menuItem)).size === rows.length, 'Each dish should appear once'),
  }),
  wasteSchema: z.object({
    days: z.coerce.number().pipe(z.union([z.literal(7), z.literal(30), z.literal(60)], 'Choose 7, 30 or 60 days')).default(30),
  }),
};
