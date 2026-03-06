'use strict';

const { query } = require('../config/database');
const { getPagination } = require('../utils/helpers');
const logger = require('../utils/logger');

/**
 * GET /api/chat/:streamId/messages
 * Fetch the last N chat messages for a stream (for replays / late joiners).
 */
async function getMessages(req, res) {
  try {
    const { streamId } = req.params;
    const { limit, offset, page } = getPagination(req.query.page, req.query.limit || '50');

    const result = await query(
      `SELECT cm.id, cm.message, cm.created_at, u.username, u.display_name, u.avatar_url
       FROM chat_messages cm
       JOIN users u ON u.id = cm.user_id
       WHERE cm.stream_id = $1 AND cm.is_deleted = FALSE
       ORDER BY cm.created_at DESC LIMIT $2 OFFSET $3`,
      [streamId, limit, offset],
    );

    const countRes = await query(
      'SELECT COUNT(*) FROM chat_messages WHERE stream_id = $1 AND is_deleted = FALSE',
      [streamId],
    );

    return res.json({
      messages: result.rows.reverse(), // chronological order
      pagination: { page, limit, total: parseInt(countRes.rows[0].count, 10) },
    });
  } catch (err) {
    logger.error('getMessages error:', err);
    return res.status(500).json({ error: 'Failed to fetch chat messages' });
  }
}

/**
 * DELETE /api/chat/:streamId/messages/:messageId
 * Soft-delete a chat message (stream owner only).
 */
async function deleteMessage(req, res) {
  try {
    const { streamId, messageId } = req.params;

    const streamRes = await query(
      'SELECT id FROM streams WHERE id = $1 AND user_id = $2 LIMIT 1',
      [streamId, req.user.id],
    );
    if (streamRes.rowCount === 0) {
      return res.status(403).json({ error: 'Forbidden – you do not own this stream' });
    }

    await query(
      'UPDATE chat_messages SET is_deleted = TRUE WHERE id = $1 AND stream_id = $2',
      [messageId, streamId],
    );

    return res.json({ message: 'Chat message deleted' });
  } catch (err) {
    logger.error('deleteMessage error:', err);
    return res.status(500).json({ error: 'Failed to delete message' });
  }
}

module.exports = { getMessages, deleteMessage };
