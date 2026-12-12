const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  return ApiResponse.send(res, 201, 'User registered successfully', result);
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return ApiResponse.send(res, 200, 'Login successful', result);
});

const getMe = asyncHandler(async (req, res) => {
  return ApiResponse.send(res, 200, 'Authenticated user retrieved successfully', {
    user: req.user,
  });
});

module.exports = {
  register,
  login,
  getMe,
};

