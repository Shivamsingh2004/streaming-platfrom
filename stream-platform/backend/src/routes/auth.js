'use strict';

const { Router } = require('express');
const {
  register, login, getProfile, refreshStreamKey,
  registerValidators, loginValidators, validate,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

const router = Router();

// POST /api/auth/register
router.post('/register', registerValidators, validate, register);

// POST /api/auth/login
router.post('/login', loginValidators, validate, login);

// GET /api/auth/profile  (protected)
router.get('/profile', authenticate, getProfile);

// POST /api/auth/refresh-stream-key  (protected)
router.post('/refresh-stream-key', authenticate, refreshStreamKey);

module.exports = router;
