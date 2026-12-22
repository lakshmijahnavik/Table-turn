// An error that knows which HTTP status code it should produce.
class AppError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

module.exports = AppError;
