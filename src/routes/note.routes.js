const express = require('express');
const router = express.Router();
const noteController = require('../controllers/note.controller');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const { validateId } = require('../middleware/validation.middleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Set up multer storage for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/notes';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /pdf|doc|docx|txt/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    if (extname) {
      return cb(null, true);
    }
    cb(new Error('Only PDF, DOC, DOCX, and TXT files are allowed'));
  }
});

// Public routes
router.get('/', noteController.getAllNotes);
router.get('/:id', validateId, noteController.getNoteById);
router.get('/subject/:subjectId', validateId, noteController.getNotesBySubject);

// Protected routes (requires authentication)
router.post('/:noteId/complete', protect, validateId, noteController.markNoteAsCompleted);

// Admin routes
router.post('/', protect, restrictTo('ADMIN'), upload.single('file'), noteController.createNote);
router.put('/:id', protect, restrictTo('ADMIN'), validateId, upload.single('file'), noteController.updateNote);
router.delete('/:id', protect, restrictTo('ADMIN'), validateId, noteController.deleteNote);

module.exports = router;