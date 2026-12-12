const ApiError = require('../utils/ApiError');

function notFoundMiddleware(req, _res, next) {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`, 'NOT_FOUND'));
}

module.exports = notFoundMiddleware;

