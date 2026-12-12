const { z } = require('zod');
const prisma = require('../prisma/client');

// Validation schemas
const quizSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters'),
  description: z.string().optional(),
  subjectId: z.string().uuid('Invalid subject ID'),
  questions: z.array(
    z.object({
      text: z.string().min(2, 'Question text must be at least 2 characters'),
      options: z.array(z.string()).min(2, 'At least 2 options are required'),
      answer: z.string().min(1, 'Answer is required')
    })
  ).min(1, 'At least one question is required')
});

const quizAttemptSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().uuid('Invalid question ID'),
      selectedAnswer: z.string()
    })
  )
});

// Get all quizzes
exports.getAllQuizzes = async (req, res) => {
  try {
    const quizzes = await prisma.quiz.findMany({
      include: {
        subject: {
          select: {
            id: true,
            name: true
          }
        },
        _count: {
          select: {
            questions: true
          }
        }
      }
    });
    
    res.status(200).json({ quizzes });
  } catch (error) {
    console.error('Get all quizzes error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get quiz by ID
exports.getQuizById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: {
        subject: {
          select: {
            id: true,
            name: true
          }
        },
        questions: true
      }
    });
    
    if (!quiz) {
      return res.status(404).json({ message: 'Quiz not found' });
    }
    
    res.status(200).json({ quiz });
  } catch (error) {
    console.error('Get quiz by ID error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Create new quiz (Admin only)
exports.createQuiz = async (req, res) => {
  try {
    // Validate request body
    const validatedData = quizSchema.parse(req.body);
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: validatedData.subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Create quiz with questions
    const quiz = await prisma.quiz.create({
      data: {
        title: validatedData.title,
        description: validatedData.description,
        subjectId: validatedData.subjectId,
        questions: {
          create: validatedData.questions.map(question => ({
            text: question.text,
            options: question.options,
            answer: question.answer
          }))
        }
      },
      include: {
        questions: true
      }
    });
    
    res.status(201).json({
      message: 'Quiz created successfully',
      quiz
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: error.errors 
      });
    }
    console.error('Create quiz error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update quiz (Admin only)
exports.updateQuiz = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate request body
    const validatedData = quizSchema.parse(req.body);
    
    // Check if quiz exists
    const quizExists = await prisma.quiz.findUnique({
      where: { id },
      include: {
        questions: true
      }
    });
    
    if (!quizExists) {
      return res.status(404).json({ message: 'Quiz not found' });
    }
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: validatedData.subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    // Delete existing questions
    await prisma.question.deleteMany({
      where: { quizId: id }
    });
    
    // Update quiz with new questions
    const quiz = await prisma.quiz.update({
      where: { id },
      data: {
        title: validatedData.title,
        description: validatedData.description,
        subjectId: validatedData.subjectId,
        questions: {
          create: validatedData.questions.map(question => ({
            text: question.text,
            options: question.options,
            answer: question.answer
          }))
        }
      },
      include: {
        questions: true
      }
    });
    
    res.status(200).json({
      message: 'Quiz updated successfully',
      quiz
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: error.errors 
      });
    }
    console.error('Update quiz error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Delete quiz (Admin only)
exports.deleteQuiz = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if quiz exists
    const quizExists = await prisma.quiz.findUnique({
      where: { id }
    });
    
    if (!quizExists) {
      return res.status(404).json({ message: 'Quiz not found' });
    }
    
    // Delete quiz (cascade will delete questions)
    await prisma.quiz.delete({
      where: { id }
    });
    
    res.status(200).json({
      message: 'Quiz deleted successfully'
    });
  } catch (error) {
    console.error('Delete quiz error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get quizzes by subject ID
exports.getQuizzesBySubject = async (req, res) => {
  try {
    const { subjectId } = req.params;
    
    // Check if subject exists
    const subjectExists = await prisma.subject.findUnique({
      where: { id: subjectId }
    });
    
    if (!subjectExists) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    
    const quizzes = await prisma.quiz.findMany({
      where: { subjectId },
      include: {
        _count: {
          select: {
            questions: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    
    res.status(200).json({ quizzes });
  } catch (error) {
    console.error('Get quizzes by subject error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Submit quiz attempt
exports.submitQuizAttempt = async (req, res) => {
  try {
    const { quizId } = req.params;
    const userId = req.user.id;
    
    // Validate request body
    const validatedData = quizAttemptSchema.parse(req.body);
    
    // Check if quiz exists
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: true
      }
    });
    
    if (!quiz) {
      return res.status(404).json({ message: 'Quiz not found' });
    }
    
    // Calculate score
    let score = 0;
    const answers = validatedData.answers;
    
    // Create a map of question IDs to answers for easier lookup
    const questionMap = {};
    quiz.questions.forEach(question => {
      questionMap[question.id] = question.answer;
    });
    
    // Check each answer
    answers.forEach(answer => {
      const correctAnswer = questionMap[answer.questionId];
      if (correctAnswer && answer.selectedAnswer === correctAnswer) {
        score++;
      }
    });
    
    // Calculate percentage score
    const percentageScore = Math.round((score / quiz.questions.length) * 100);
    
    // Create quiz attempt
    const quizAttempt = await prisma.quizAttempt.create({
      data: {
        userId,
        quizId,
        score: percentageScore,
        answers: validatedData.answers
      }
    });
    
    res.status(201).json({
      message: 'Quiz submitted successfully',
      attempt: {
        id: quizAttempt.id,
        score: percentageScore,
        totalQuestions: quiz.questions.length,
        correctAnswers: score
      }
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: error.errors 
      });
    }
    console.error('Submit quiz attempt error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get quiz attempts for a user
exports.getUserQuizAttempts = async (req, res) => {
  try {
    const userId = req.user.id;
    
    const attempts = await prisma.quizAttempt.findMany({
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
            },
            _count: {
              select: {
                questions: true
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    
    res.status(200).json({ attempts });
  } catch (error) {
    console.error('Get user quiz attempts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};