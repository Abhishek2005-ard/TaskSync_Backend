const express = require('express');
const authRoutes = require('./auth.routes');
const projectRoutes = require('./project.routes');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'TeamFlow-API is healthy',
  });
});

router.use('/auth', authRoutes);
router.use('/projects', projectRoutes);

module.exports = router;

