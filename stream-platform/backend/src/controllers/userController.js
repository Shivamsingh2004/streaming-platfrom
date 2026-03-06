'use strict';

const { query } = require('../config/database');
const { getPagination } = require('../utils/helpers');
const logger = require('../utils/logger');

/**
 * GET /api/users/:username
 * Public profile for any user.
 */
async function getUser(req, res) {
  try {
    const { username } = req.params;

    const result = await query(
      `SELECT id, username, display_name, avatar_url, bio, is_streamer, created_at
       FROM users WHERE username = $1 LIMIT 1`,
      [username],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json({ user: result.rows[0] });
  } catch (err) {
    logger.error('getUser error:', err);
    return res.status(500).json({ error: 'Failed to fetch user' });
  }
}

/**
 * GET /api/users/:username/streams
 * Past and live streams for a user.
 */
async function getUserStreams(req, res) {
  try {
    const { username } = req.params;
    const { limit, offset, page } = getPagination(req.query.page, req.query.limit);

    const userRes = await query('SELECT id FROM users WHERE username = $1 LIMIT 1', [username]);
    if (userRes.rowCount === 0) return res.status(404).json({ error: 'User not found' });

    const userId = userRes.rows[0].id;

    const result = await query(
      `SELECT * FROM streams WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    );

    const countRes = await query('SELECT COUNT(*) FROM streams WHERE user_id = $1', [userId]);

    return res.json({
      streams: result.rows,
      pagination: { page, limit, total: parseInt(countRes.rows[0].count, 10) },
    });
  } catch (err) {
    logger.error('getUserStreams error:', err);
    return res.status(500).json({ error: 'Failed to fetch streams' });
  }
}

/**
 * POST /api/users/:username/follow
 * Follow a streamer.
 */
async function followUser(req, res) {
  try {
    const { username } = req.params;
    const followerId = req.user.id;

    const targetRes = await query('SELECT id FROM users WHERE username = $1 LIMIT 1', [username]);
    if (targetRes.rowCount === 0) return res.status(404).json({ error: 'User not found' });

    const followingId = targetRes.rows[0].id;
    if (followingId === followerId) {
      return res.status(400).json({ error: 'Cannot follow yourself' });
    }

    await query(
      `INSERT INTO followers (follower_id, following_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [followerId, followingId],
    );

    return res.json({ message: `Now following ${username}` });
  } catch (err) {
    logger.error('followUser error:', err);
    return res.status(500).json({ error: 'Failed to follow user' });
  }
}

/**
 * DELETE /api/users/:username/follow
 * Unfollow a streamer.
 */
async function unfollowUser(req, res) {
  try {
    const { username } = req.params;
    const followerId = req.user.id;

    const targetRes = await query('SELECT id FROM users WHERE username = $1 LIMIT 1', [username]);
    if (targetRes.rowCount === 0) return res.status(404).json({ error: 'User not found' });

    const followingId = targetRes.rows[0].id;

    await query(
      'DELETE FROM followers WHERE follower_id = $1 AND following_id = $2',
      [followerId, followingId],
    );

    return res.json({ message: `Unfollowed ${username}` });
  } catch (err) {
    logger.error('unfollowUser error:', err);
    return res.status(500).json({ error: 'Failed to unfollow user' });
  }
}

/**
 * GET /api/users/:username/followers
 */
async function getFollowers(req, res) {
  try {
    const { username } = req.params;
    const { limit, offset, page } = getPagination(req.query.page, req.query.limit);

    const userRes = await query('SELECT id FROM users WHERE username = $1 LIMIT 1', [username]);
    if (userRes.rowCount === 0) return res.status(404).json({ error: 'User not found' });

    const userId = userRes.rows[0].id;

    const result = await query(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, f.created_at AS followed_at
       FROM followers f
       JOIN users u ON u.id = f.follower_id
       WHERE f.following_id = $1
       ORDER BY f.created_at DESC LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    );

    const countRes = await query('SELECT COUNT(*) FROM followers WHERE following_id = $1', [userId]);

    return res.json({
      followers: result.rows,
      pagination: { page, limit, total: parseInt(countRes.rows[0].count, 10) },
    });
  } catch (err) {
    logger.error('getFollowers error:', err);
    return res.status(500).json({ error: 'Failed to fetch followers' });
  }
}

module.exports = { getUser, getUserStreams, followUser, unfollowUser, getFollowers };
