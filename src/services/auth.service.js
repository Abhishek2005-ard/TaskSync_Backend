const ApiError = require('../utils/ApiError');
const { hashPassword, comparePassword } = require('../utils/password');
const { signAccessToken } = require('../utils/jwt');
const userRepository = require('../repositories/user.repository');

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function register({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await userRepository.findByEmail(normalizedEmail);
  if (existingUser) {
    throw new ApiError(409, 'Email is already registered', 'EMAIL_ALREADY_EXISTS');
  }

  const passwordHash = await hashPassword(password);

  let createdUser;
  try {
    createdUser = await userRepository.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });
  } catch (err) {
    if (err && err.code === 'P2002') {
      throw new ApiError(409, 'Email is already registered', 'EMAIL_ALREADY_EXISTS');
    }
    throw err;
  }

  const user = sanitizeUser(createdUser);
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
  });

  return {
    user,
    accessToken,
  };
}

async function login({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const userRecord = await userRepository.findByEmailForAuth(normalizedEmail);
  if (!userRecord) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const isPasswordValid = await comparePassword(password, userRecord.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!userRecord.isActive) {
    throw new ApiError(403, 'Account is deactivated', 'ACCOUNT_INACTIVE');
  }

  const user = sanitizeUser(userRecord);
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
  });

  return {
    user,
    accessToken,
  };
}

module.exports = {
  register,
  login,
};

