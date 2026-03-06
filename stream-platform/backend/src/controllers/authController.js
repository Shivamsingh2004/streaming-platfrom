'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const { query } = require('../config/database');
const { validate } = require('../middleware/validate');
const { generateStreamKey } = require('../utils/helpers');
const logger = require('../utils/logger');

// ── Validation chains ──────────────────────────────────────────────────────────
const registerValidators = [
  body('username')
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('Username must be 3-50 characters')
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username may only contain letters, numbers, underscores and hyphens'),
  body('email').isEmail().normalizeEmail().withMessage('Invalid email address'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters'),
];

const loginValidators = [
  body('email').isEmail().normalizeEmail().withMessage('Invalid email address'),
  body('password').notEmpty().withMessage('Password is required'),
];

// ── Helpers ────────────────────────────────────────────────────────────────────
function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  );
}

// ── Controllers ────────────────────────────────────────────────────────────────

/**
 * POST /api/auth/register
 * Creates a new user account and issues a JWT.
 */
async function register(req, res) {
  try {
    const { username, email, password, displayName } = req.body;

    // Check uniqueness
    const exists = await query(
      'SELECT id FROM users WHERE email = $1 OR username = $2 LIMIT 1',
      [email, username],
    );
    if (exists.rowCount > 0) {
      return res.status(409).json({ error: 'Email or username already taken' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const streamKey = generateStreamKey(username);

    const result = await query(
      `INSERT INTO users (username, email, password_hash, display_name, stream_key)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, username, email, display_name, stream_key, created_at`,
      [username, email, passwordHash, displayName || username, streamKey],
    );

    const user = result.rows[0];
    const token = signToken(user);

    return res.status(201).json({ token, user: { ...user, password_hash: undefined } });
  } catch (err) {
    logger.error('register error:', err);
    return res.status(500).json({ error: 'Registration failed' });
  }
}

/**
 * POST /api/auth/login
 * Validates credentials and issues a JWT.
 */
async function login(req, res) {
  try {
    const { email, password } = req.body;

    const result = await query(
      'SELECT id, username, email, display_name, password_hash, stream_key, avatar_url FROM users WHERE email = $1 LIMIT 1',
      [email],
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = signToken(user);
    const { password_hash: _ph, ...safeUser } = user;

    return res.json({ token, user: safeUser });
  } catch (err) {
    logger.error('login error:', err);
    return res.status(500).json({ error: 'Login failed' });
  }
}

/**
 * GET /api/auth/profile
 * Returns the authenticated user's profile.
 */
async function getProfile(req, res) {
  try {
    const result = await query(
      `SELECT id, username, email, display_name, avatar_url, bio, is_streamer, stream_key, created_at
       FROM users WHERE id = $1 LIMIT 1`,
      [req.user.id],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json({ user: result.rows[0] });
  } catch (err) {
    logger.error('getProfile error:', err);
    return res.status(500).json({ error: 'Failed to fetch profile' });
  }
}

/**
 * POST /api/auth/refresh-stream-key
 * Generates a new RTMP stream key for the authenticated user.
 */
async function refreshStreamKey(req, res) {
  try {
    const streamKey = generateStreamKey(req.user.username);
    await query('UPDATE users SET stream_key = $1 WHERE id = $2', [streamKey, req.user.id]);
    return res.json({ stream_key: streamKey });
  } catch (err) {
    logger.error('refreshStreamKey error:', err);
    return res.status(500).json({ error: 'Failed to refresh stream key' });
  }
}

module.exports = {
  registerValidators,
  loginValidators,
  register,
  login,
  getProfile,
  refreshStreamKey,
  validate,
};
