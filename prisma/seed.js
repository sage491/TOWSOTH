const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed data creation...');

  // Clean up existing data
  await prisma.progress.deleteMany({});
  await prisma.quizAttempt.deleteMany({});
  await prisma.question.deleteMany({});
  await prisma.quiz.deleteMany({});
  await prisma.note.deleteMany({});
  await prisma.video.deleteMany({});
  await prisma.enrollment.deleteMany({});
  await prisma.subject.deleteMany({});
  await prisma.user.deleteMany({});

  console.log('Database cleaned');

  // Create users
  const adminPassword = await bcrypt.hash('admin123', 10);
  const studentPassword = await bcrypt.hash('student123', 10);

  const admin = await prisma.user.create({
    data: {
      name: 'Admin User',
      email: 'admin@towsoth.edu',
      password: adminPassword,
      role: 'ADMIN'
    }
  });

  const students = await Promise.all([
    prisma.user.create({
      data: {
        name: 'John Doe',
        email: 'john@example.com',
        password: studentPassword,
        role: 'STUDENT'
      }
    }),
    prisma.user.create({
      data: {
        name: 'Jane Smith',
        email: 'jane@example.com',
        password: studentPassword,
        role: 'STUDENT'
      }
    }),
    prisma.user.create({
      data: {
        name: 'Bob Johnson',
        email: 'bob@example.com',
        password: studentPassword,
        role: 'STUDENT'
      }
    }),
    prisma.user.create({
      data: {
        name: 'Alice Brown',
        email: 'alice@example.com',
        password: studentPassword,
        role: 'STUDENT'
      }
    })
  ]);

  console.log('Users created');

  // Create subjects
  const subjects = await Promise.all([
    prisma.subject.create({
      data: {
        title: 'Introduction to Programming',
        description: 'Learn the basics of programming with JavaScript',
        imageUrl: 'https://example.com/images/programming.jpg'
      }
    }),
    prisma.subject.create({
      data: {
        title: 'Web Development Fundamentals',
        description: 'HTML, CSS, and JavaScript for beginners',
        imageUrl: 'https://example.com/images/webdev.jpg'
      }
    }),
    prisma.subject.create({
      data: {
        title: 'Database Design',
        description: 'Learn SQL and database modeling',
        imageUrl: 'https://example.com/images/database.jpg'
      }
    }),
    prisma.subject.create({
      data: {
        title: 'Mobile App Development',
        description: 'Build apps for iOS and Android',
        imageUrl: 'https://example.com/images/mobile.jpg'
      }
    })
  ]);

  console.log('Subjects created');

  // Create enrollments
  const enrollments = [];
  for (const student of students) {
    for (const subject of subjects) {
      // Randomly enroll students in subjects (70% chance)
      if (Math.random() < 0.7) {
        enrollments.push(
          prisma.enrollment.create({
            data: {
              userId: student.id,
              subjectId: subject.id
            }
          })
        );
      }
    }
  }
  await Promise.all(enrollments);

  console.log('Enrollments created');

  // Create notes for each subject
  const notes = [];
  for (const subject of subjects) {
    for (let i = 1; i <= 3; i++) {
      notes.push(
        prisma.note.create({
          data: {
            title: `${subject.title} - Note ${i}`,
            content: `This is the content for note ${i} of ${subject.title}. It contains important information about the subject.`,
            fileUrl: i % 2 === 0 ? `https://example.com/files/${subject.title.toLowerCase().replace(/\s+/g, '-')}-note-${i}.pdf` : null,
            subjectId: subject.id
          }
        })
      );
    }
  }
  const createdNotes = await Promise.all(notes);

  console.log('Notes created');

  // Create videos for each subject
  const videos = [];
  for (const subject of subjects) {
    for (let i = 1; i <= 3; i++) {
      videos.push(
        prisma.video.create({
          data: {
            title: `${subject.title} - Video ${i}`,
            description: `This is video ${i} for ${subject.title}. Watch and learn!`,
            url: `https://www.youtube.com/embed/dQw4w9WgXcQ?si=${Math.floor(Math.random() * 1000000)}`,
            duration: Math.floor(Math.random() * 20) + 5, // 5-25 minutes
            subjectId: subject.id
          }
        })
      );
    }
  }
  const createdVideos = await Promise.all(videos);

  console.log('Videos created');

  // Create quizzes for each subject
  const quizzes = [];
  for (const subject of subjects) {
    for (let i = 1; i <= 2; i++) {
      quizzes.push(
        prisma.quiz.create({
          data: {
            title: `${subject.title} - Quiz ${i}`,
            description: `Test your knowledge of ${subject.title} with this quiz.`,
            timeLimit: 15, // 15 minutes
            subjectId: subject.id,
            questions: {
              create: [
                {
                  question: `Question 1 for ${subject.title} Quiz ${i}`,
                  options: ['Option A', 'Option B', 'Option C', 'Option D'],
                  correctOption: Math.floor(Math.random() * 4)
                },
                {
                  question: `Question 2 for ${subject.title} Quiz ${i}`,
                  options: ['Option A', 'Option B', 'Option C', 'Option D'],
                  correctOption: Math.floor(Math.random() * 4)
                },
                {
                  question: `Question 3 for ${subject.title} Quiz ${i}`,
                  options: ['Option A', 'Option B', 'Option C', 'Option D'],
                  correctOption: Math.floor(Math.random() * 4)
                },
                {
                  question: `Question 4 for ${subject.title} Quiz ${i}`,
                  options: ['Option A', 'Option B', 'Option C', 'Option D'],
                  correctOption: Math.floor(Math.random() * 4)
                },
                {
                  question: `Question 5 for ${subject.title} Quiz ${i}`,
                  options: ['Option A', 'Option B', 'Option C', 'Option D'],
                  correctOption: Math.floor(Math.random() * 4)
                }
              ]
            }
          }
        })
      );
    }
  }
  const createdQuizzes = await Promise.all(quizzes);

  console.log('Quizzes and questions created');

  // Create progress records (mark some notes and videos as completed)
  const progress = [];
  for (const student of students) {
    // Get enrollments for this student
    const studentEnrollments = await prisma.enrollment.findMany({
      where: { userId: student.id },
      select: { subjectId: true }
    });

    const enrolledSubjectIds = studentEnrollments.map(e => e.subjectId);

    // For each enrolled subject, mark some notes and videos as completed
    for (const subjectId of enrolledSubjectIds) {
      // Get notes for this subject
      const subjectNotes = createdNotes.filter(note => note.subjectId === subjectId);
      
      // Mark some notes as completed (70% chance)
      for (const note of subjectNotes) {
        if (Math.random() < 0.7) {
          progress.push(
            prisma.progress.create({
              data: {
                userId: student.id,
                noteId: note.id
              }
            })
          );
        }
      }

      // Get videos for this subject
      const subjectVideos = createdVideos.filter(video => video.subjectId === subjectId);
      
      // Mark some videos as completed (60% chance)
      for (const video of subjectVideos) {
        if (Math.random() < 0.6) {
          progress.push(
            prisma.progress.create({
              data: {
                userId: student.id,
                videoId: video.id
              }
            })
          );
        }
      }
    }
  }
  await Promise.all(progress);

  console.log('Progress records created');

  // Create quiz attempts
  const quizAttempts = [];
  for (const student of students) {
    // Get enrollments for this student
    const studentEnrollments = await prisma.enrollment.findMany({
      where: { userId: student.id },
      select: { subjectId: true }
    });

    const enrolledSubjectIds = studentEnrollments.map(e => e.subjectId);

    // For each enrolled subject, create some quiz attempts
    for (const subjectId of enrolledSubjectIds) {
      // Get quizzes for this subject
      const subjectQuizzes = createdQuizzes.filter(quiz => quiz.subjectId === subjectId);
      
      // Create attempts for some quizzes (50% chance)
      for (const quiz of subjectQuizzes) {
        if (Math.random() < 0.5) {
          // Get questions for this quiz
          const questions = await prisma.question.findMany({
            where: { quizId: quiz.id }
          });
          
          // Generate random answers
          const answers = questions.map(q => Math.floor(Math.random() * 4));
          
          // Calculate score (some correct, some incorrect)
          let score = 0;
          for (let i = 0; i < questions.length; i++) {
            if (answers[i] === questions[i].correctOption) {
              score += 1;
            }
          }
          
          // Convert to percentage
          const scorePercentage = (score / questions.length) * 100;
          
          quizAttempts.push(
            prisma.quizAttempt.create({
              data: {
                userId: student.id,
                quizId: quiz.id,
                answers,
                score: scorePercentage,
                completed: true
              }
            })
          );
        }
      }
    }
  }
  await Promise.all(quizAttempts);

  console.log('Quiz attempts created');

  console.log('Seed data creation completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });