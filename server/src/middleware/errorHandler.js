const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

/**
 * Central error handler: every error thrown in a route ends up here and is
 * turned into a consistent JSON body: { error: { message, details? } }.
 */
// eslint-disable-next-line no-unused-vars -- Express needs 4 args to treat this as an error handler
function errorHandler(err, _req, res, _next) {
  let status = 500;
  let message = 'Something went wrong. Please try again later.';
  let details;

  if (err instanceof ApiError) {
    status = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  }

  if (status >= 500 && process.env.NODE_ENV !== 'test') {
    console.error(err);
  }

  res.status(status).json({ error: details ? { message, details } : { message } });
}

module.exports = errorHandler;
