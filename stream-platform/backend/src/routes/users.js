'use strict';

const { Router } = require('express');
const {
  getUser, getUserStreams, followUser, unfollowUser, getFollowers,
} = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');

const router = Router();

router.get('/:username', getUser);
router.get('/:username/streams', getUserStreams);
router.get('/:username/followers', getFollowers);
router.post('/:username/follow', authenticate, followUser);
router.delete('/:username/follow', authenticate, unfollowUser);

module.exports = router;
