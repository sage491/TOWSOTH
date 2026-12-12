const { z } = require('zod');
const prisma = require('../prisma/client');
const path = require('path');
const fs = require('fs');

// Validation schema
const noteSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters'),
  content: z.string().optional(),
  subjectId: z.string().uuid('Invalid subject ID')
});

// Get all notes
exports.getAllNotes = async (req, res) => {
  try {
    const notes = await prisma.note.findMany({
      include: {
        subject: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    
    res.status(200).json({ notes });
  } catch (error) {
    console.error('Get all notes error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get note by ID
exports.getNoteById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const note = await prisma.note.findUnique({
      where: { id },
      include: {
        subject: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    
    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }
    
    res.status(200).json({ note });
  } catch (error) {
    console.error('Get note by ID error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Create new note (Admin only)
exports.createNote = async (req, res) => {
  try {
    // Validate request body
    const validatedData = noteSchema.parse(req.body);
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: validatedData.subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Handle file upload if present
    let filePath = null;
    if (req.file) {
      filePath = `/uploads/notes/${req.file.filename}`;
    }
    
    // Create note
    const note = await prisma.note.create({
      data: {
        title: validatedData.title,
        content: validatedData.content,
        filePath,
        subjectId: validatedData.subjectId
      }
    });
    
    res.status(201).json({
      message: 'Note created successfully',
      note
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: error.errors 
      });
    }
    console.error('Create note error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update note (Admin only)
exports.updateNote = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate request body
    const validatedData = noteSchema.parse(req.body);
    
    // Check if note exists
    const noteExists = await prisma.note.findUnique({
      where: { id }
    });
    
    if (!noteExists) {
      return res.status(404).json({ message: 'Note not found' });
    }
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: validatedData.subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Handle file upload if present
    let filePath = noteExists.filePath;
    if (req.file) {
      // Delete old file if exists
      if (noteExists.filePath) {
        const oldFilePath = path.join(__dirname, '../../', noteExists.filePath);
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      }
      filePath = `/uploads/notes/${req.file.filename}`;
    }
    
    // Update note
    const note = await prisma.note.update({
      where: { id },
      data: {
        title: validatedData.title,
        content: validatedData.content,
        filePath,
        subjectId: validatedData.subjectId
      }
    });
    
    res.status(200).json({
      message: 'Note updated successfully',
      note
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: error.errors 
      });
    }
    console.error('Update note error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete note (Admin only)
exports.deleteNote = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if note exists
    const noteExists = await prisma.note.findUnique({
      where: { id }
    });
    
    if (!noteExists) {
      return res.status(404).json({ message: 'Note not found' });
    }
    
    // Delete file if exists
    if (noteExists.filePath) {
      const filePath = path.join(__dirname, '../../', noteExists.filePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    
    // Delete note
    await prisma.note.delete({
      where: { id }
    });
    
    res.status(200).json({
      message: 'Note deleted successfully'
    });
  } catch (error) {
    console.error('Delete note error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get notes by subject ID
exports.getNotesBySubject = async (req, res) => {
  try {
    const { subjectId } = req.params;
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    const notes = await prisma.note.findMany({
      where: { subjectId },
      orderBy: { createdAt: 'desc' }
    });
    
    res.status(200).json({ notes });
  } catch (error) {
    console.error('Get notes by subject error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Mark note as completed
exports.markNoteAsCompleted = async (req, res) => {
  try {
    const { noteId } = req.params;
    const userId = req.user.id;
    
    // Check if note exists
    const noteExists = await prisma.note.findUnique({
      where: { id: noteId }
    });
    
    if (!noteExists) {
      return res.status(404).json({ message: 'Note not found' });
    }
    
    // Check if progress already exists
    const progressExists = await prisma.progress.findFirst({
      where: {
        userId,
        noteId
      }
    });
    
    if (progressExists) {
      // Update existing progress
      const progress = await prisma.progress.update({
        where: { id: progressExists.id },
        data: { completed: true }
      });
      
      return res.status(200).json({
        message: 'Note marked as completed',
        progress
      });
    }
    
    // Create new progress
    const progress = await prisma.progress.create({
      data: {
        userId,
        noteId,
        completed: true
      }
    });
    
    res.status(201).json({
      message: 'Note marked as completed',
      progress
    });
  } catch (error) {
    console.error('Mark note as completed error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};