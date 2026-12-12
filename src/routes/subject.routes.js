const express = require('express');
const router = express.Router();
const subjectController = require('../controllers/subject.controller');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const { validateId } = require('../middleware/validation.middleware');

// Public routes
router.get('/', subjectController.getAllSubjects);
router.get('/:id', validateId, subjectController.getSubjectById);

// Protected routes (requires authentication)
router.get('/enrolled/me', protect, subjectController.getEnrolledSubjects);
router.post('/enroll', protect, subjectController.enrollInSubject);

// Admin routes
router.post('/', protect, restrictTo('ADMIN'), subjectController.createSubject);
router.put('/:id', protect, restrictTo('ADMIN'), validateId, subjectController.updateSubject);
router.delete('/:id', protect, restrictTo('ADMIN'), validateId, subjectController.deleteSubject);

module.exports = router;