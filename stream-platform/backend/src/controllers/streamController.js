'use strict';

const { body, param, query: qv } = require('express-validator');
const { query } = require('../config/database');
const { getRedisClient } = require('../config/redis');
const { validate } = require('../middleware/validate');
const { getPagination } = require('../utils/helpers');
const logger = require('../utils/logger');

// ── Validators ─────────────────────────────────────────────────────────────────
const createStreamValidators = [
  body('title').trim().isLength({ min: 1, max: 255 }).withMessage('Title is required (max 255 chars)'),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('category').optional().trim().isLength({ max: 100 }),
];

// ── Controllers ────────────────────────────────────────────────────────────────

/**
 * POST /api/streams
 * Create a new stream record (pending start).
 */
async function createStream(req, res) {
  try {
    const { title, description, category, tags } = req.body;
    const userId = req.user.id;

    const result = await query(
      `INSERT INTO streams (user_id, title, description, category, tags)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [userId, title, description || null, category || null, tags || []],
    );

    return res.status(201).json({ stream: result.rows[0] });
  } catch (err) {
    logger.error('createStream error:', err);
    return res.status(500).json({ error: 'Failed to create stream' });
  }
}

/**
 * POST /api/streams/:id/start
 * Mark a stream as live.  Called by the streamer (or RTMP webhook).
 */
async function startStream(req, res) {
  try {
    const { id } = req.params;

    const streamRes = await query(
      'SELECT * FROM streams WHERE id = $1 AND user_id = $2 LIMIT 1',
      [id, req.user.id],
    );
    if (streamRes.rowCount === 0) {
      return res.status(404).json({ error: 'Stream not found or access denied' });
    }

    const hlsUrl = `${process.env.HLS_BASE_URL || 'http://localhost:8080/hls'}/${id}/index.m3u8`;

    const updated = await query(
      `UPDATE streams SET is_live = TRUE, started_at = NOW(), hls_url = $2, updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [id, hlsUrl],
    );

    const redis = getRedisClient();
    await redis.set(`stream:live:${id}`, '1', 'EX', 86400);

    return res.json({ stream: updated.rows[0] });
  } catch (err) {
    logger.error('startStream error:', err);
    return res.status(500).json({ error: 'Failed to start stream' });
  }
}

/**
 * POST /api/streams/:id/stop
 * Mark a stream as offline.
 */
async function stopStream(req, res) {
  try {
    const { id } = req.params;

    const streamRes = await query(
      'SELECT * FROM streams WHERE id = $1 AND user_id = $2 LIMIT 1',
      [id, req.user.id],
    );
    if (streamRes.rowCount === 0) {
      return res.status(404).json({ error: 'Stream not found or access denied' });
    }

    const updated = await query(
      `UPDATE streams SET is_live = FALSE, ended_at = NOW(), updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [id],
    );

    const redis = getRedisClient();
    await redis.del(`stream:live:${id}`);
    await redis.del(`stream:viewers:${id}`);

    return res.json({ stream: updated.rows[0] });
  } catch (err) {
    logger.error('stopStream error:', err);
    return res.status(500).json({ error: 'Failed to stop stream' });
  }
}

/**
 * GET /api/streams
 * List all currently live streams with pagination.
 */
async function getLiveStreams(req, res) {
  try {
    const { limit, offset, page } = getPagination(req.query.page, req.query.limit);
    const { category } = req.query;

    let sql = `
      SELECT s.*, u.username, u.display_name, u.avatar_url
      FROM streams s
      JOIN users u ON u.id = s.user_id
      WHERE s.is_live = TRUE
    `;
    const params = [];

    if (category) {
      params.push(category);
      sql += ` AND s.category = $${params.length}`;
    }

    sql += ` ORDER BY s.viewer_count DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const [streamsResult, countResult] = await Promise.all([
      query(sql, params),
      query(
        `SELECT COUNT(*) FROM streams WHERE is_live = TRUE ${category ? 'AND category = $1' : ''}`,
        category ? [category] : [],
      ),
    ]);

    return res.json({
      streams: streamsResult.rows,
      pagination: {
        page,
        limit,
        total: parseInt(countResult.rows[0].count, 10),
      },
    });
  } catch (err) {
    logger.error('getLiveStreams error:', err);
    return res.status(500).json({ error: 'Failed to fetch streams' });
  }
}

/**
 * GET /api/streams/:id
 * Get details for a single stream.
 */
async function getStream(req, res) {
  try {
    const { id } = req.params;

    const result = await query(
      `SELECT s.*, u.username, u.display_name, u.avatar_url
       FROM streams s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 LIMIT 1`,
      [id],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Stream not found' });
    }

    const stream = result.rows[0];

    // Enrich with live viewer count from Redis
    try {
      const redis = getRedisClient();
      const count = await redis.get(`stream:viewers:${id}`);
      if (count !== null) stream.viewer_count = parseInt(count, 10);
    } catch {
      // Redis may be unavailable – use DB value
    }

    return res.json({ stream });
  } catch (err) {
    logger.error('getStream error:', err);
    return res.status(500).json({ error: 'Failed to fetch stream' });
  }
}

/**
 * GET /api/streams/:id/viewer-count
 * Returns the real-time viewer count from Redis.
 */
async function getViewerCount(req, res) {
  try {
    const { id } = req.params;
    const redis = getRedisClient();
    const count = await redis.get(`stream:viewers:${id}`);
    return res.json({ stream_id: id, viewer_count: parseInt(count || '0', 10) });
  } catch (err) {
    logger.error('getViewerCount error:', err);
    return res.status(500).json({ error: 'Failed to get viewer count' });
  }
}

/**
 * GET /api/streams/:id/analytics
 * Returns historical analytics for a stream.
 */
async function getStreamAnalytics(req, res) {
  try {
    const { id } = req.params;

    // Only the stream owner can see analytics
    const streamRes = await query(
      'SELECT id FROM streams WHERE id = $1 AND user_id = $2 LIMIT 1',
      [id, req.user.id],
    );
    if (streamRes.rowCount === 0) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const result = await query(
      'SELECT viewer_count, chat_rate, recorded_at FROM stream_analytics WHERE stream_id = $1 ORDER BY recorded_at ASC',
      [id],
    );

    return res.json({ analytics: result.rows });
  } catch (err) {
    logger.error('getStreamAnalytics error:', err);
    return res.status(500).json({ error: 'Failed to fetch analytics' });
  }
}

/**
 * POST /api/streams/webhook/on-publish
 * Called by Nginx RTMP when a stream starts. Validates stream key.
 */
async function onPublishWebhook(req, res) {
  try {
    const { name: streamKey } = req.body; // Nginx RTMP sends the stream key as `name`
    if (!streamKey) return res.status(400).send('Missing stream key');

    const result = await query(
      'SELECT id, username FROM users WHERE stream_key = $1 LIMIT 1',
      [streamKey],
    );

    if (result.rowCount === 0) {
      // Reject the stream
      return res.status(403).send('Invalid stream key');
    }

    // Allow the stream
    return res.status(200).send('OK');
  } catch (err) {
    logger.error('onPublishWebhook error:', err);
    return res.status(500).send('Error');
  }
}

/**
 * POST /api/streams/webhook/on-done
 * Called by Nginx RTMP when a stream ends.
 */
async function onDoneWebhook(req, res) {
  try {
    const { name: streamKey } = req.body;
    if (streamKey) {
      await query(
        `UPDATE streams SET is_live = FALSE, ended_at = NOW(), updated_at = NOW()
         WHERE user_id = (SELECT id FROM users WHERE stream_key = $1) AND is_live = TRUE`,
        [streamKey],
      );
    }
    return res.status(200).send('OK');
  } catch (err) {
    logger.error('onDoneWebhook error:', err);
    return res.status(500).send('Error');
  }
}

module.exports = {
  createStreamValidators,
  createStream,
  startStream,
  stopStream,
  getLiveStreams,
  getStream,
  getViewerCount,
  getStreamAnalytics,
  onPublishWebhook,
  onDoneWebhook,
  validate,
};
