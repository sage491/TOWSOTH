const express = require('express');
const router = express.Router();
const leaderboardController = require('../controllers/leaderboard.controller');
const { protect } = require('../middleware/auth.middleware');
const { validateId } = require('../middleware/validation.middleware');

// Public routes
router.get('/', leaderboardController.getGlobalLeaderboard);
router.get('/subject/:subjectId', validateId, leaderboardController.getSubjectLeaderboard);

module.exports = router;