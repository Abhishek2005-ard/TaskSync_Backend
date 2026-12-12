const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/jwt');
const userRepository = require('../repositories/user.repository');

const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication token is required', 'UNAUTHORIZED');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication token is required', 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Authentication token has expired'
        : 'Invalid authentication token';
    throw new ApiError(401, message, 'INVALID_TOKEN');
  }

  if (!decoded || !decoded.sub) {
    throw new ApiError(401, 'Invalid authentication token', 'INVALID_TOKEN');
  }

  const user = await userRepository.findPublicById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'User associated with token no longer exists', 'UNAUTHORIZED');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated', 'ACCOUNT_INACTIVE');
  }

  req.user = user;
  next();
});

module.exports = {
  authenticate,
};

