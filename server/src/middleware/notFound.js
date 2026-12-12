const ApiError = require('../utils/ApiError');

// Runs only when no route matched.
function notFound(req, _res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

module.exports = notFound;
