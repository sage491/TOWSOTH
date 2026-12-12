const express = require('express');
const router = express.Router();
const progressController = require('../controllers/progress.controller');
const { protect } = require('../middleware/auth.middleware');
const { validateId } = require('../middleware/validation.middleware');

// Protected routes (requires authentication)
router.get('/me', protect, progressController.getUserProgress);
router.get('/subject/:subjectId', protect, validateId, progressController.getUserProgressBySubject);
router.get('/completed', protect, progressController.getCompletedItems);
router.get('/pending', protect, progressController.getPendingItems);

module.exports = router;