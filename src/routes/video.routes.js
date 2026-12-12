const express = require('express');
const router = express.Router();
const videoController = require('../controllers/video.controller');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const { validateId } = require('../middleware/validation.middleware');

// Public routes
router.get('/', videoController.getAllVideos);
router.get('/:id', validateId, videoController.getVideoById);
router.get('/subject/:subjectId', validateId, videoController.getVideosBySubject);

// Protected routes (requires authentication)
router.post('/:videoId/watch', protect, validateId, videoController.markVideoAsWatched);

// Admin routes
router.post('/', protect, restrictTo('ADMIN'), videoController.createVideo);
router.put('/:id', protect, restrictTo('ADMIN'), validateId, videoController.updateVideo);
router.delete('/:id', protect, restrictTo('ADMIN'), validateId, videoController.deleteVideo);

module.exports = router;