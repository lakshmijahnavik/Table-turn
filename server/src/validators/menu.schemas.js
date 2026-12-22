const { z, atLeastOne, objectId } = require('./common.schemas');

const menuFields = z.object({
  name: z.string().trim().min(2, 'Name needs at least 2 characters').max(120, 'Name is too long'),
  price: z
    .number('Price must be a number')
    .min(0, 'Price cannot be negative')
    .max(100000, 'Price is too high'),
  category: z.string().trim().min(2, 'Category needs at least 2 characters').max(60, 'Category is too long'),
  isVeg: z.boolean(),
  isAvailable: z.boolean().optional(),
});

module.exports = {
  createMenuItemSchema: menuFields,
  updateMenuItemSchema: atLeastOne(menuFields),
  restaurantParams: z.object({ restaurantId: objectId }),
};
