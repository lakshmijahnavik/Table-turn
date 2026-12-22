// Every error in the API leaves through here, so the client always gets:
//   { "error": { "status": 400, "message": "...", "details": [] } }
const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError(404, `No route for ${req.method} ${req.originalUrl}`));
}

// Express recognises an error handler by its FOUR arguments. Keep `next`.
function errorHandler(err, req, res, next) {
  let status = 500;
  let message = 'Something went wrong on the server';
  let details = [];

  if (err instanceof AppError) {
    ({ status, message, details } = err);
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  } else if (err.code === 11000) {
    // 11000 is MongoDB's code for "a unique index already has this value"
    status = 409;
    message = 'That value already exists';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = err.message;
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid value for ${err.path}`;
  } else {
    console.error(err); // unexpected: log it, but never show internals to the client
  }

  res.status(status).json({ error: { status, message, details } });
}

module.exports = { notFound, errorHandler };
