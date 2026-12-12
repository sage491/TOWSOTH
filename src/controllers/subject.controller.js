const { z } = require('zod');
const prisma = require('../prisma/client');

// Validation schema
const subjectSchema = z.object({
  name: z.string().min(2, 'Subject name must be at least 2 characters'),
  description: z.string().optional()
});

// Get all subjects
exports.getAllSubjects = async (req, res) => {
  try {
    const subjects = await prisma.subject.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            notes: true,
            videos: true,
            quizzes: true
          }
        }
      }
    });
    
    res.status(200).json({ subjects });
  } catch (error) {
    console.error('Get all subjects error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get subject by ID
exports.getSubjectById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const subject = await prisma.subject.findUnique({
      where: { id },
      include: {
        notes: true,
        videos: true,
        quizzes: true
      }
    });
    
    if (!subject) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    res.status(200).json({ subject });
  } catch (error) {
    console.error('Get subject by ID error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Create new subject (Admin only)
exports.createSubject = async (req, res) => {
  try {
    // Validate request body
    const validatedData = subjectSchema.parse(req.body);
    
    // Create subject
    const subject = await prisma.subject.create({
      data: {
        name: validatedData.name,
        description: validatedData.description
      }
    });
    
    res.status(201).json({
      message: 'Subject created successfully',
      subject
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: error.errors 
      });
    }
    console.error('Create subject error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update subject (Admin only)
exports.updateSubject = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate request body
    const validatedData = subjectSchema.parse(req.body);
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Update subject
    const subject = await prisma.subject.update({
      where: { id },
      data: {
        name: validatedData.name,
        description: validatedData.description
      }
    });
    
    res.status(200).json({
      message: 'Subject updated successfully',
      subject
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: error.errors 
      });
    }
    console.error('Update subject error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete subject (Admin only)
exports.deleteSubject = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Delete subject
    await prisma.subject.delete({
      where: { id }
    });
    
    res.status(200).json({
      message: 'Subject deleted successfully'
    });
  } catch (error) {
    console.error('Delete subject error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get enrolled subjects for a student
exports.getEnrolledSubjects = async (req, res) => {
  try {
    const userId = req.user.id;
    
    const enrollments = await prisma.enrollment.findMany({
      where: { userId },
      include: {
        subject: {
          include: {
            _count: {
              select: {
                notes: true,
                videos: true,
                quizzes: true
              }
            }
          }
        }
      }
    });
    
    const subjects = enrollments.map(enrollment => enrollment.subject);
    
    res.status(200).json({ subjects });
  } catch (error) {
    console.error('Get enrolled subjects error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Enroll student in a subject
exports.enrollInSubject = async (req, res) => {
  try {
    const userId = req.user.id;
    const { subjectId } = req.body;
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Check if already enrolled
    const alreadyEnrolled = await prisma.enrollment.findFirst({
      where: {
        userId,
        subjectId
      }
    });
    
    if (alreadyEnrolled) {
      return res.status(400).json({ message: 'Already enrolled in this subject' });
    }
    
    // Create enrollment
    const enrollment = await prisma.enrollment.create({
      data: {
        userId,
        subjectId
      },
      include: {
        subject: true
      }
    });
    
    res.status(201).json({
      message: 'Enrolled successfully',
      enrollment
    });
  } catch (error) {
    console.error('Enroll in subject error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};