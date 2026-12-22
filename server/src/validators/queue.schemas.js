const { z, objectId } = require('./common.schemas');

const partySize = z
  .number('Party size must be a number')
  .int('Party size must be a whole number')
  .min(1, 'Party size must be at least 1')
  .max(50, 'Party size cannot be over 50');

module.exports = {
  joinSchema: z.object({ restaurant: objectId, partySize }),
  previewSchema: z.object({ restaurant: objectId, partySize: z.coerce.number().pipe(partySize) }),
};
