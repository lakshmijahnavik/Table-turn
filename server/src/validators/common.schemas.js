const { z } = require('zod');

// A MongoDB id is 24 hexadecimal characters.
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const idParams = z.object({ id: objectId });

// For PATCH requests: every field is optional, but at least one must be sent.
const atLeastOne = (schema) =>
  schema.partial().refine((data) => Object.keys(data).length > 0, 'Nothing to update');

module.exports = { z, objectId, idParams, atLeastOne };
