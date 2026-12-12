const prisma = require('../prisma/client');

// Get global leaderboard
exports.getGlobalLeaderboard = async (req, res) => {
  try {
    // Get all users with STUDENT role
    const students = await prisma.user.findMany({
      where: { role: 'STUDENT' },
      select: {
        id: true,
        name: true,
        progress: {
          where: { completed: true }
        },
        quizAttempts: true
      }
    });
    
    // Calculate scores for each student
    const leaderboard = students.map(student => {
      // Count completed notes and videos
      const completedItems = student.progress.length;
      
      // Calculate average quiz score
      const quizScores = student.quizAttempts.map(attempt => attempt.score);
      const averageQuizScore = quizScores.length > 0
        ? quizScores.reduce((sum, score) => sum + score, 0) / quizScores.length
        : 0;
      
      // Calculate total score (completed items + average quiz score)
      const totalScore = completedItems + averageQuizScore;
      
      return {
        userId: student.id,
        name: student.name,
        completedItems,
        quizAttempts: student.quizAttempts.length,
        averageQuizScore: Math.round(averageQuizScore * 10) / 10,
        totalScore: Math.round(totalScore * 10) / 10
      };
    });
    
    // Sort by total score (descending)
    leaderboard.sort((a, b) => b.totalScore - a.totalScore);
    
    // Add rank
    const rankedLeaderboard = leaderboard.map((entry, index) => ({
      rank: index + 1,
      ...entry
    }));
    
    res.status(200).json({ leaderboard: rankedLeaderboard });
  } catch (error) {
    console.error('Get global leaderboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get leaderboard by subject
exports.getSubjectLeaderboard = async (req, res) => {
  try {
    const { subjectId } = req.params;
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Get all enrolled students for the subject
    const enrollments = await prisma.enrollment.findMany({
      where: { subjectId },
      select: {
        userId: true,
        user: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    
    const studentIds = enrollments.map(enrollment => enrollment.userId);
    
    if (studentIds.length === 0) {
      return res.status(200).json({ leaderboard: [] });
    }
    
    // Get all notes and videos for the subject
    const notes = await prisma.note.findMany({
      where: { subjectId },
      select: { id: true }
    });
    
    const videos = await prisma.video.findMany({
      where: { subjectId },
      select: { id: true }
    });
    
    const noteIds = notes.map(note => note.id);
    const videoIds = videos.map(video => video.id);
    
    // Get all quizzes for the subject
    const quizzes = await prisma.quiz.findMany({
      where: { subjectId },
      select: { id: true }
    });
    
    const quizIds = quizzes.map(quiz => quiz.id);
    
    // Calculate scores for each student
    const leaderboardPromises = studentIds.map(async (studentId) => {
      // Count completed notes for this subject
      const completedNotes = await prisma.progress.count({
        where: {
          userId: studentId,
          noteId: { in: noteIds },
          completed: true
        }
      });
      
      // Count watched videos for this subject
      const watchedVideos = await prisma.progress.count({
        where: {
          userId: studentId,
          videoId: { in: videoIds },
          completed: true
        }
      });
      
      // Get quiz attempts for this subject
      const quizAttempts = await prisma.quizAttempt.findMany({
        where: {
          userId: studentId,
          quizId: { in: quizIds }
        },
        select: {
          quizId: true,
          score: true
        }
      });
      
      // Calculate average quiz score
      const quizScores = quizAttempts.map(attempt => attempt.score);
      const averageQuizScore = quizScores.length > 0
        ? quizScores.reduce((sum, score) => sum + score, 0) / quizScores.length
        : 0;
      
      // Calculate total score
      const completedItems = completedNotes + watchedVideos;
      const totalScore = completedItems + averageQuizScore;
      
      const student = enrollments.find(e => e.userId === studentId).user;
      
      return {
        userId: studentId,
        name: student.name,
        completedNotes,
        watchedVideos,
        completedItems,
        quizAttempts: quizAttempts.length,
        averageQuizScore: Math.round(averageQuizScore * 10) / 10,
        totalScore: Math.round(totalScore * 10) / 10
      };
    });
    
    const leaderboard = await Promise.all(leaderboardPromises);
    
    // Sort by total score (descending)
    leaderboard.sort((a, b) => b.totalScore - a.totalScore);
    
    // Add rank
    const rankedLeaderboard = leaderboard.map((entry, index) => ({
      rank: index + 1,
      ...entry
    }));
    
    res.status(200).json({
      subject: {
        id: subjectId,
        name: subjectExists.name
      },
      leaderboard: rankedLeaderboard
    });
  } catch (error) {
    console.error('Get subject leaderboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};