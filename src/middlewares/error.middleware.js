const env = require('../config/env');
const logger = require('../config/logger');
const ApiError = require('../utils/ApiError');

function normalizeError(err) {
  if (err instanceof ApiError) {
    return err;
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return new ApiError(400, 'Malformed JSON request body', 'INVALID_JSON');
  }

  if (err && err.code === 'P2002') {
    return new ApiError(409, 'Resource already exists', 'CONFLICT');
  }

  if (err && err.code === 'P2025') {
    return new ApiError(404, 'Requested resource not found', 'NOT_FOUND');
  }

  if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
    return new ApiError(401, 'Invalid or expired authentication token', 'INVALID_TOKEN');
  }

  const statusCode = err.statusCode || err.status || 500;
  const message =
    statusCode === 500 && env.isProduction
      ? 'Internal server error'
      : err.message || 'Internal server error';

  return new ApiError(statusCode, message, 'INTERNAL_ERROR');
}

function errorMiddleware(err, _req, res, _next) {
  const apiError = normalizeError(err);

  if (apiError.statusCode >= 500) {
    logger.error(err);
  }

  const errorPayload = {
    message: apiError.message,
    code: apiError.code,
  };

  if (apiError.details) {
    errorPayload.details = apiError.details;
  }

  if (env.nodeEnv === 'development' && apiError.statusCode >= 500 && err.stack) {
    errorPayload.stack = err.stack;
  }

  return res.status(apiError.statusCode).json({
    success: false,
    error: errorPayload,
  });
}

module.exports = errorMiddleware;

