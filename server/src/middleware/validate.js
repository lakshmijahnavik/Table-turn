// Checks part of the request against a Zod schema before the controller runs.
// `part` is 'body' (default), 'params' (/tables/:id) or 'query' (?search=dosa).
// The cleaned result is put on req.valid[part]; unknown fields are stripped out.
const AppError = require('../utils/AppError');

const validate = (schema, part = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[part] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    throw new AppError(400, 'Please check the highlighted fields', details);
  }
  req.valid = { ...req.valid, [part]: result.data };
  if (part === 'body') req.body = result.data;
  next();
};

module.exports = validate;
