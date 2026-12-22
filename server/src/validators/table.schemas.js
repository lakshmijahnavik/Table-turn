const { z, atLeastOne } = require('./common.schemas');

const tableFields = z.object({
  label: z.string().trim().min(1, 'Enter a label, like T1').max(30, 'Label is too long'),
  capacity: z
    .number('Capacity must be a number')
    .int('Capacity must be a whole number')
    .min(1, 'Capacity must be at least 1')
    .max(50, 'Capacity cannot be over 50'),
  isActive: z.boolean().optional(),
});

module.exports = {
  createTableSchema: tableFields,
  updateTableSchema: atLeastOne(tableFields),
};
