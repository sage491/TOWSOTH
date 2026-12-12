const express = require('express');
const router = express.Router();
const quizController = require('../controllers/quiz.controller');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const { validateId } = require('../middleware/validation.middleware');

// Public routes
router.get('/', quizController.getAllQuizzes);
router.get('/:id', validateId, quizController.getQuizById);
router.get('/subject/:subjectId', validateId, quizController.getQuizzesBySubject);

// Protected routes (requires authentication)
router.post('/:quizId/submit', protect, validateId, quizController.submitQuizAttempt);
router.get('/attempts/me', protect, quizController.getUserQuizAttempts);

// Admin routes
router.post('/', protect, restrictTo('ADMIN'), quizController.createQuiz);
router.put('/:id', protect, restrictTo('ADMIN'), validateId, quizController.updateQuiz);
router.delete('/:id', protect, restrictTo('ADMIN'), validateId, quizController.deleteQuiz);

module.exports = router;