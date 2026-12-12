const prisma = require('../prisma/client');

// Get progress for current user
exports.getUserProgress = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Get all progress records for the user
    const progress = await prisma.progress.findMany({
      where: { userId },
      include: {
        note: {
          select: {
            id: true,
            title: true,
            subjectId: true,
            subject: {
              select: {
                id: true,
                name: true
              }
            }
          }
        },
        video: {
          select: {
            id: true,
            title: true,
            subjectId: true,
            subject: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      }
    });
    
    // Get quiz attempts
    const quizAttempts = await prisma.quizAttempt.findMany({
      where: { userId },
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            subjectId: true,
            subject: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    
    res.status(200).json({
      progress,
      quizAttempts
    });
  } catch (error) {
    console.error('Get user progress error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get progress by subject for current user
exports.getUserProgressBySubject = async (req, res) => {
  try {
    const userId = req.user.id;
    const { subjectId } = req.params;
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Get all notes for the subject
    const notes = await prisma.note.findMany({
      where: { subjectId },
      select: {
        id: true,
        title: true,
        progress: {
          where: { userId }
        }
      }
    });
    
    // Get all videos for the subject
    const videos = await prisma.video.findMany({
      where: { subjectId },
      select: {
        id: true,
        title: true,
        progress: {
          where: { userId }
        }
      }
    });
    
    // Get all quizzes for the subject
    const quizzes = await prisma.quiz.findMany({
      where: { subjectId },
      select: {
        id: true,
        title: true,
        attempts: {
          where: { userId },
          orderBy: { createdAt: 'desc' }
        }
      }
    });
    
    // Calculate completion percentages
    const notesTotal = notes.length;
    const notesCompleted = notes.filter(note => 
      note.progress.length > 0 && note.progress[0].completed
    ).length;
    
    const videosTotal = videos.length;
    const videosCompleted = videos.filter(video => 
      video.progress.length > 0 && video.progress[0].completed
    ).length;
    
    const quizzesTotal = quizzes.length;
    const quizzesAttempted = quizzes.filter(quiz => 
      quiz.attempts.length > 0
    ).length;
    
    // Calculate overall progress
    const totalItems = notesTotal + videosTotal + quizzesTotal;
    const completedItems = notesCompleted + videosCompleted + quizzesAttempted;
    const overallProgress = totalItems > 0 
      ? Math.round((completedItems / totalItems) * 100) 
      : 0;
    
    res.status(200).json({
      subjectId,
      subjectName: subjectExists.name,
      notes: {
        total: notesTotal,
        completed: notesCompleted,
        percentage: notesTotal > 0 ? Math.round((notesCompleted / notesTotal) * 100) : 0,
        items: notes.map(note => ({
          id: note.id,
          title: note.title,
          completed: note.progress.length > 0 && note.progress[0].completed
        }))
      },
      videos: {
        total: videosTotal,
        completed: videosCompleted,
        percentage: videosTotal > 0 ? Math.round((videosCompleted / videosTotal) * 100) : 0,
        items: videos.map(video => ({
          id: video.id,
          title: video.title,
          completed: video.progress.length > 0 && video.progress[0].completed
        }))
      },
      quizzes: {
        total: quizzesTotal,
        attempted: quizzesAttempted,
        percentage: quizzesTotal > 0 ? Math.round((quizzesAttempted / quizzesTotal) * 100) : 0,
        items: quizzes.map(quiz => ({
          id: quiz.id,
          title: quiz.title,
          attempted: quiz.attempts.length > 0,
          bestScore: quiz.attempts.length > 0 
            ? Math.max(...quiz.attempts.map(attempt => attempt.score))
            : null
        }))
      },
      overallProgress
    });
  } catch (error) {
    console.error('Get user progress by subject error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get completed items for current user
exports.getCompletedItems = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Get completed notes
    const completedNotes = await prisma.progress.findMany({
      where: {
        userId,
        completed: true,
        noteId: { not: null }
      },
      include: {
        note: {
          select: {
            id: true,
            title: true,
            subjectId: true,
            subject: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      }
    });
    
    // Get watched videos
    const watchedVideos = await prisma.progress.findMany({
      where: {
        userId,
        completed: true,
        videoId: { not: null }
      },
      include: {
        video: {
          select: {
            id: true,
            title: true,
            subjectId: true,
            subject: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      }
    });
    
    // Get quiz attempts
    const quizAttempts = await prisma.quizAttempt.findMany({
      where: { userId },
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            subjectId: true,
            subject: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    
    res.status(200).json({
      completedNotes,
      watchedVideos,
      quizAttempts
    });
  } catch (error) {
    console.error('Get completed items error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get pending items for current user
exports.getPendingItems = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Get enrolled subjects
    const enrollments = await prisma.enrollment.findMany({
      where: { userId },
      select: { subjectId: true }
    });
    
    const subjectIds = enrollments.map(enrollment => enrollment.subjectId);
    
    if (subjectIds.length === 0) {
      return res.status(200).json({
        pendingNotes: [],
        pendingVideos: [],
        pendingQuizzes: []
      });
    }
    
    // Get all notes from enrolled subjects
    const allNotes = await prisma.note.findMany({
      where: {
        subjectId: { in: subjectIds }
      },
      select: {
        id: true,
        title: true,
        subjectId: true,
        subject: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    
    // Get completed note IDs
    const completedNoteProgress = await prisma.progress.findMany({
      where: {
        userId,
        completed: true,
        noteId: { not: null }
      },
      select: { noteId: true }
    });
    
    const completedNoteIds = completedNoteProgress.map(progress => progress.noteId);
    
    // Filter pending notes
    const pendingNotes = allNotes.filter(note => !completedNoteIds.includes(note.id));
    
    // Get all videos from enrolled subjects
    const allVideos = await prisma.video.findMany({
      where: {
        subjectId: { in: subjectIds }
      },
      select: {
        id: true,
        title: true,
        subjectId: true,
        subject: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    
    // Get watched video IDs
    const watchedVideoProgress = await prisma.progress.findMany({
      where: {
        userId,
        completed: true,
        videoId: { not: null }
      },
      select: { videoId: true }
    });
    
    const watchedVideoIds = watchedVideoProgress.map(progress => progress.videoId);
    
    // Filter pending videos
    const pendingVideos = allVideos.filter(video => !watchedVideoIds.includes(video.id));
    
    // Get all quizzes from enrolled subjects
    const allQuizzes = await prisma.quiz.findMany({
      where: {
        subjectId: { in: subjectIds }
      },
      select: {
        id: true,
        title: true,
        subjectId: true,
        subject: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    
    // Get attempted quiz IDs
    const quizAttempts = await prisma.quizAttempt.findMany({
      where: { userId },
      select: { quizId: true }
    });
    
    const attemptedQuizIds = quizAttempts.map(attempt => attempt.quizId);
    
    // Filter pending quizzes
    const pendingQuizzes = allQuizzes.filter(quiz => !attemptedQuizIds.includes(quiz.id));
    
    res.status(200).json({
      pendingNotes,
      pendingVideos,
      pendingQuizzes
    });
  } catch (error) {
    console.error('Get pending items error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};