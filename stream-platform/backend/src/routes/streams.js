'use strict';

const { Router } = require('express');
const {
  createStream, startStream, stopStream,
  getLiveStreams, getStream, getViewerCount,
  getStreamAnalytics, onPublishWebhook, onDoneWebhook,
  createStreamValidators, validate,
} = require('../controllers/streamController');
const { authenticate, optionalAuth } = require('../middleware/auth');

const router = Router();

// Nginx RTMP webhooks (no JWT required – called from Nginx server)
router.post('/webhook/on-publish', onPublishWebhook);
router.post('/webhook/on-done', onDoneWebhook);

// Public routes
router.get('/', optionalAuth, getLiveStreams);
router.get('/:id', optionalAuth, getStream);
router.get('/:id/viewer-count', getViewerCount);

// Protected routes
router.post('/', authenticate, createStreamValidators, validate, createStream);
router.post('/:id/start', authenticate, startStream);
router.post('/:id/stop', authenticate, stopStream);
router.get('/:id/analytics', authenticate, getStreamAnalytics);

module.exports = router;
