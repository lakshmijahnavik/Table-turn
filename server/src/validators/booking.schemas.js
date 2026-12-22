const { z, objectId } = require('./common.schemas');

const day = z.iso.date('Pick a valid date');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Pick a valid time');
const partySize = z
  .number('Party size must be a number')
  .int('Party size must be a whole number')
  .min(1, 'Party size must be at least 1')
  .max(50, 'Party size cannot be over 50');

module.exports = {
  availabilitySchema: z.object({
    restaurant: objectId,
    date: day,
    // Everything in a query string arrives as text, so convert it first.
    partySize: z.coerce.number().pipe(partySize),
    exclude: objectId.optional(), // when rescheduling: ignore this booking's own hold
  }),
  createBookingSchema: z.object({ restaurant: objectId, date: day, time, partySize }),
  rescheduleSchema: z.object({ date: day, time, partySize }),
};
