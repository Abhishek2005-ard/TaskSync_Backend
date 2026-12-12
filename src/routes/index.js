const express = require('express');
const authRoutes = require('./auth.routes');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'TeamFlow-API is healthy',
  });
});

router.use('/auth', authRoutes);

module.exports = router;

