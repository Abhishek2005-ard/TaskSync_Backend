const ApiError = require('../utils/ApiError');

function formatZodIssues(issues, target) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || target,
    message: issue.message,
  }));
}

function validate(schema, target = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      return next(
        new ApiError(
          400,
          'Validation failed',
          'VALIDATION_ERROR',
          formatZodIssues(result.error.issues, target)
        )
      );
    }

    req[target] = result.data;
    return next();
  };
}

module.exports = validate;

