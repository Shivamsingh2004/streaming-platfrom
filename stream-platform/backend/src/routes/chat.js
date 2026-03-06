'use strict';

const { Router } = require('express');
const { getMessages, deleteMessage } = require('../controllers/chatController');
const { authenticate } = require('../middleware/auth');

const router = Router();

// GET /api/chat/:streamId/messages
router.get('/:streamId/messages', getMessages);

// DELETE /api/chat/:streamId/messages/:messageId  (stream owner)
router.delete('/:streamId/messages/:messageId', authenticate, deleteMessage);

module.exports = router;
