# MERN Online Exam & Assessment Platform

A capstone-ready full-stack MERN app: teachers create exams & questions, students take timed exams with auto-grading.

## Stack
- **MongoDB** (Mongoose ODM)
- **Express.js** (REST API + JWT auth)
- **React** (Vite) + React Router + Axios
- **Node.js**

## Project structure
```
server/   # Express API
client/   # React (Vite) frontend
```

## Prerequisites
- Node.js 18+
- MongoDB running locally (`mongodb://127.0.0.1:27017/exam_platform`) OR a MongoDB Atlas URI

## Setup

### 1. Backend
```bash
cd server
npm install
cp .env.example .env   # then edit MONGO_URI / JWT_SECRET
npm run dev            # starts on http://localhost:5000
```

### 2. Frontend
```bash
cd client
npm install
npm run dev            # starts on http://localhost:5173
```

The frontend expects the API at `http://localhost:5000/api` (see `client/src/api/axios.js`).

## Default flow
1. Register a **teacher** account (role: `teacher`) and a **student** account (role: `student`).
2. Teacher: create an exam → add MCQ questions (mark `correctIndex`).
3. Student: see published exams → take exam (timer enforced) → auto-graded score.
4. Teacher: view all attempts per exam.

## API summary
- `POST /api/auth/register` `{name,email,password,role}`
- `POST /api/auth/login` `{email,password}` → `{token,user}`
- `GET  /api/exams` (student: published only; teacher: own)
- `POST /api/exams` (teacher)
- `GET  /api/exams/:id` (without correct answers for students)
- `POST /api/exams/:id/questions` (teacher)
- `POST /api/exams/:id/attempt` `{answers:[{questionId,selectedIndex}]}` → auto-graded result
- `GET  /api/exams/:id/results` (teacher) | `GET /api/attempts/me` (student)

## Notes for capstone defense
- JWT auth with role-based middleware (`requireRole`).
- Server-side grading (client never sees correct answers).
- Mongoose schema validation + indexes on `email`, `exam` refs.
- Easy extensions: anti-cheat (tab blur), question randomization, analytics, file uploads.

## New features (v2)

- **Question Bank** — teachers store reusable questions (`/api/bank`), tag them, then bulk-import a tag into any exam.
- **Randomization** — per-exam toggles: `shuffleQuestions`, `shuffleOptions`, `randomPickCount` (draw N from a pool).
- **Question types** — `single`, `multi`, `truefalse`, `short` (case-insensitive with an `acceptedAnswers` list). Server grades all types.
- **Anti-cheat** — TakeExam listens for `visibilitychange` and `fullscreenchange`. Each violation increments a counter; exceeding `maxViolations` auto-submits. Attempts store `violations` and `autoSubmitted` flags.
- **Review mode** — `/api/attempts/:id/review` returns questions with correct answers + explanations. Students see it if `exam.allowReview` is on; teachers can review any attempt on their own exam.
- **Analytics** — `/api/exams/:id/analytics` returns attempt count, average, pass rate, score distribution (10 buckets), and per-question difficulty.

## New pages
- `/bank` — Question Bank (teacher)
- `/exams/:id/analytics` — Analytics dashboard (teacher)
- `/attempts/:id/review` — Answer review (student + teacher)
