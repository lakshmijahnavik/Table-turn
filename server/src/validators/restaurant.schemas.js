const { z, atLeastOne } = require('./common.schemas');

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time, like 21:30');
const text = (label, max = 120) =>
  z.string().trim().min(2, `${label} needs at least 2 characters`).max(max, `${label} is too long`);

// isApproved and owner are deliberately missing: an owner must not be able to set them.
const restaurantFields = z.object({
  name: text('Name'),
  address: text('Address', 250),
  city: text('City', 80),
  cuisine: text('Cuisine', 80),
  openingHours: z
    .object({ open: time, close: time })
    .refine((h) => h.open !== h.close, 'Opening and closing time cannot be the same'),
  avgDiningMinutes: z
    .number('Average dining time must be a number')
    .int('Average dining time must be whole minutes')
    .min(10, 'Average dining time must be at least 10 minutes')
    .max(300, 'Average dining time cannot be over 300 minutes'),
});

module.exports = {
  createRestaurantSchema: restaurantFields,
  updateRestaurantSchema: atLeastOne(restaurantFields),
  approvalSchema: z.object({ isApproved: z.boolean() }),
  searchSchema: z.object({
    search: z.string().trim().max(80).optional(),
    cuisine: z.string().trim().max(80).optional(),
  }),
};
