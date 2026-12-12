const prisma = require('../prisma/client');
const { z } = require('zod');

// Get all users (Admin only)
exports.getAllUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: {
          select: {
            enrollments: true,
            progress: true,
            quizAttempts: true
          }
        }
      }
    });
    
    res.status(200).json({ users });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get user by ID (Admin only)
exports.getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        enrollments: {
          include: {
            subject: true
          }
        },
        progress: {
          include: {
            note: true,
            video: true
          }
        },
        quizAttempts: {
          include: {
            quiz: true
          }
        }
      }
    });
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.status(200).json({ user });
  } catch (error) {
    console.error('Get user by ID error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update user role (Admin only)
exports.updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    
    // Validate role
    if (!['STUDENT', 'ADMIN'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
    
    // Check if user exists
    const userExists = await prisma.user.findUnique({
      where: { id }
    });
    
    if (!userExists) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Update user role
    const user = await prisma.user.update({
      where: { id },
      data: { role },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });
    
    res.status(200).json({
      message: 'User role updated successfully',
      user
    });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get system statistics (Admin only)
exports.getSystemStats = async (req, res) => {
  try {
    // Count users by role
    const userStats = await prisma.user.groupBy({
      by: ['role'],
      _count: {
        id: true
      }
    });
    
    // Format user stats
    const formattedUserStats = {};
    userStats.forEach(stat => {
      formattedUserStats[stat.role] = stat._count.id;
    });
    
    // Count total subjects
    const totalSubjects = await prisma.subject.count();
    
    // Count total notes
    const totalNotes = await prisma.note.count();
    
    // Count total videos
    const totalVideos = await prisma.video.count();
    
    // Count total quizzes
    const totalQuizzes = await prisma.quiz.count();
    
    // Count total enrollments
    const totalEnrollments = await prisma.enrollment.count();
    
    // Count total quiz attempts
    const totalQuizAttempts = await prisma.quizAttempt.count();
    
    // Count total progress records
    const totalProgress = await prisma.progress.count();
    
    res.status(200).json({
      users: formattedUserStats,
      totalSubjects,
      totalNotes,
      totalVideos,
      totalQuizzes,
      totalEnrollments,
      totalQuizAttempts,
      totalProgress
    });
  } catch (error) {
    console.error('Get system stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete user (Admin only)
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if user exists
    const userExists = await prisma.user.findUnique({
      where: { id }
    });
    
    if (!userExists) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Prevent deleting self
    if (id === req.user.id) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }
    
    // Delete user
    await prisma.user.delete({
      where: { id }
    });
    
    res.status(200).json({
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};