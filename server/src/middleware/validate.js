const ApiError = require('../utils/ApiError');

/**
 * Builds a middleware that checks req[source] ("body", "query" or "params")
 * against a Zod schema. On success the cleaned value is stored in
 * req.validated[source]; on failure a 400 with per-field messages is thrown.
 */
function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || null,
        message: issue.message,
      }));
      return next(ApiError.badRequest('Validation failed', details));
    }
    req.validated = { ...req.validated, [source]: result.data };
    return next();
  };
}

module.exports = validate;
