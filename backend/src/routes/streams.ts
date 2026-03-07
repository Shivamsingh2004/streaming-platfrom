import { Router } from 'express';
import { body } from 'express-validator';
import {
  createStream,
  startStream,
  stopStream,
  getLiveStreams,
  getStreamById,
} from '../controllers/streamController';
import { authenticate } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';

const router = Router();

router.get('/live', getLiveStreams);
router.get('/:id', getStreamById);
router.post('/', authenticate,
  [body('title').trim().isLength({ min: 1, max: 200 })],
  validateRequest,
  createStream
);
router.post('/:id/start', authenticate, startStream);
router.post('/:id/stop', authenticate, stopStream);

export default router;
