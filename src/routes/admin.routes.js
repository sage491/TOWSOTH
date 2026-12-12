const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const { validateId } = require('../middleware/validation.middleware');

// All routes require admin privileges
router.use(protect, restrictTo('ADMIN'));

// User management routes
router.get('/users', adminController.getAllUsers);
router.get('/users/:id', validateId, adminController.getUserById);
router.patch('/users/:id/role', validateId, adminController.updateUserRole);
router.delete('/users/:id', validateId, adminController.deleteUser);

// System statistics
router.get('/stats', adminController.getSystemStats);

module.exports = router;