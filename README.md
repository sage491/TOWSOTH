# Towsoth Edu Backend

A complete backend for the Towsoth Edu platform built with Node.js, Express, Prisma, and PostgreSQL.

## Features

- **Authentication & User Management**
  - JWT-based authentication (login, signup, logout)
  - Role-based access control (Student, Admin)
  - Secure password hashing with bcrypt

- **Student Dashboard**
  - APIs for enrolled subjects
  - Subject details (notes, videos, quizzes)
  - Progress tracking

- **Subject & Content Management**
  - Subject listing and details
  - Notes and videos management
  - Support for file uploads and video embeds

- **Quiz System**
  - Quiz creation and management
  - Quiz attempts and scoring
  - Question management

- **Leaderboard System**
  - Global and subject-specific leaderboards
  - Students ranked by progress and quiz scores

- **Admin Features**
  - User management
  - Content management (subjects, notes, videos, quizzes)
  - System statistics

- **Progress Tracking**
  - Completed/pending tasks for students
  - Quiz scores, notes completed, videos watched

## Tech Stack

- **Backend**: Node.js, Express
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: JWT, bcrypt
- **Validation**: Zod
- **File Handling**: Multer

## Project Structure

```
├── prisma/
│   ├── schema.prisma    # Database schema
│   └── seed.js          # Seed data for testing
├── src/
│   ├── controllers/     # Request handlers
│   ├── middleware/      # Custom middleware
│   ├── prisma/          # Prisma client
│   ├── routes/          # API routes
│   └── index.js         # Entry point
├── .env                 # Environment variables
├── .gitignore           # Git ignore file
├── package.json         # Dependencies and scripts
└── README.md            # Project documentation
```

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- PostgreSQL database
- npm or yarn

### Installation

1. Clone the repository:
   ```
   git clone <repository-url>
   cd towsoth-edu-backend
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Set up environment variables:
   Create a `.env` file in the root directory with the following variables:
   ```
   DATABASE_URL="postgresql://username:password@localhost:5432/towsoth_edu"
   JWT_SECRET="your-secret-key"
   PORT=5000
   NODE_ENV=development
   ```

4. Run database migrations:
   ```
   npx prisma migrate dev --name init
   ```

5. Seed the database with test data:
   ```
   npx prisma db seed
   ```

### Running the Application

- Development mode:
  ```
  npm run dev
  ```

- Production mode:
  ```
  npm start
  ```

## Deploying to Vercel

Vercel detects the exported Express app in `src/index.js` and deploys it as a
function. The project build generates the Prisma client.

1. Import the repository into Vercel and set these Production environment
   variables:
   - `DATABASE_URL`: connection string for a reachable PostgreSQL database.
   - `JWT_SECRET`: a long, randomly generated secret.
   - `FRONTEND_URL`: the exact origin allowed to call the API (optional; defaults
     to `https://towsoth-edu.com`).
2. Deploy and verify the root route returns the API welcome message.
3. Before using database-backed routes, initialize the database from
   `prisma/schema.prisma` (for a new database, run `npx prisma db push` with the
   production `DATABASE_URL` from a trusted environment).

Vercel functions do not persist local filesystem writes, and `express.static()`
does not serve assets on Vercel. Note uploads therefore need durable object
storage and a corresponding serving URL before relying on uploads in production.

## API Documentation

### Authentication

- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login and get JWT token
- `GET /api/auth/profile` - Get current user profile

### Subjects

- `GET /api/subjects` - Get all subjects
- `GET /api/subjects/:id` - Get subject by ID
- `GET /api/subjects/enrolled` - Get enrolled subjects (authenticated)
- `POST /api/subjects/enroll/:id` - Enroll in a subject (authenticated)
- `POST /api/subjects` - Create a new subject (admin only)
- `PUT /api/subjects/:id` - Update a subject (admin only)
- `DELETE /api/subjects/:id` - Delete a subject (admin only)

### Notes

- `GET /api/notes` - Get all notes
- `GET /api/notes/:id` - Get note by ID
- `GET /api/notes/subject/:subjectId` - Get notes by subject
- `POST /api/notes/:id/complete` - Mark note as completed (authenticated)
- `POST /api/notes` - Create a new note (admin only)
- `PUT /api/notes/:id` - Update a note (admin only)
- `DELETE /api/notes/:id` - Delete a note (admin only)

### Videos

- `GET /api/videos` - Get all videos
- `GET /api/videos/:id` - Get video by ID
- `GET /api/videos/subject/:subjectId` - Get videos by subject
- `POST /api/videos/:id/watch` - Mark video as watched (authenticated)
- `POST /api/videos` - Create a new video (admin only)
- `PUT /api/videos/:id` - Update a video (admin only)
- `DELETE /api/videos/:id` - Delete a video (admin only)

### Quizzes

- `GET /api/quizzes` - Get all quizzes
- `GET /api/quizzes/:id` - Get quiz by ID
- `GET /api/quizzes/subject/:subjectId` - Get quizzes by subject
- `POST /api/quizzes/:quizId/submit` - Submit quiz attempt (authenticated)
- `GET /api/quizzes/attempts/me` - Get user's quiz attempts (authenticated)
- `POST /api/quizzes` - Create a new quiz (admin only)
- `PUT /api/quizzes/:id` - Update a quiz (admin only)
- `DELETE /api/quizzes/:id` - Delete a quiz (admin only)

### Progress

- `GET /api/progress` - Get user's overall progress (authenticated)
- `GET /api/progress/subject/:subjectId` - Get progress by subject (authenticated)
- `GET /api/progress/completed` - Get completed items (authenticated)
- `GET /api/progress/pending` - Get pending items (authenticated)

### Leaderboard

- `GET /api/leaderboard` - Get global leaderboard
- `GET /api/leaderboard/subject/:subjectId` - Get subject leaderboard

### Admin

- `GET /api/admin/users` - Get all users (admin only)
- `GET /api/admin/users/:id` - Get user by ID (admin only)
- `PATCH /api/admin/users/:id/role` - Update user role (admin only)
- `DELETE /api/admin/users/:id` - Delete user (admin only)
- `GET /api/admin/stats` - Get system statistics (admin only)

## Test Accounts

After seeding the database, you can use these test accounts:

- **Admin**:
  - Email: admin@towsoth.edu
  - Password: admin123

- **Student**:
  - Email: john@example.com
  - Password: student123