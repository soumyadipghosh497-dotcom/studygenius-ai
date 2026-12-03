# AI Student Study Buddy

A full-stack, responsive AI study dashboard for college students built with **React**, **TypeScript**, **Tailwind CSS**, **Express**, and the **Google Gemini API** (`@google/genai`).

## Main Features

- **AI Academic Chat** — Multi-turn college tutor chatbot tailored to your subject and academic level, with Markdown formatting and copy support.
- **Short Notes Generator** — Concise, exam-ready notes with definitions, formulas, comparison tables, and common exam pitfalls.
- **MCQ Exam Generator (10, 20, or 50 Questions)** — Generates four-option multiple-choice questions with interactive grading, instant right/wrong explanations, answer-key reveal, filter tabs, and pagination. Fifty-question exams run in two structured server batches for complete, reliable output.
- **Exam Preparation Guides** — Structured midterm and final study roadmaps with high-yield concepts/formulas, common mistakes to avoid, and expandable short-answer model outlines.
- **Week-by-Week Roadmap** — Generates a structured 4, 6, 8, or 12-week learning plan tailored to your subject, weekly study pace, and goal, complete with prerequisites, practice tasks, checkable weekly milestones, and a final capstone.
- **Explain Topic & Quick Revision** — First-principles conceptual breakdowns and active-recall self-test revision sheets.
- **Pomodoro Focus Timer** — Built-in 25 / 5 / 15-minute study timer with progress bar, optional synthesized chime, and daily completed focus session tracking.
- **College Subject Selection** — Mathematics, Physics, Chemistry, Biology, Computer Science, and Engineering.
- **Export & Local Session History** — Export professionally formatted **PDF** study sheets (including separate MCQ answer keys and AI Chat transcripts), copy to clipboard, print, or download plain `.txt` files, with recent generated sheets saved locally in the browser.

## Architecture

- **Frontend (`src/`)**: React 19 + Vite + Tailwind CSS v4. Communicates exclusively with `/api/*` routes; no API keys are exposed in browser code.
- **Backend (`server.ts`)**: Express server running on port `3000` (with Vite middleware in development and static `dist/` serving in production). Handles all Google Gemini requests through `@google/genai` using `process.env.GEMINI_API_KEY`.
  - `GET /api/health` — Health check endpoint.
  - `POST /api/chat` — Multi-turn academic tutor endpoint.
  - `POST /api/generate` — Structured generator endpoint for Short Notes, 10/20/50 MCQs, Exam Preparation Guides, Explain Topic, and Quick Revision.

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` and set your Gemini API key:

   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   GEMINI_MODEL="gemini-4-hydrogen"
   ```

3. **Run the development server**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000` in your browser.

4. **Type-check and build for production**

   ```bash
   npm run lint
   npm run build
   NODE_ENV=production npm start
   ```

## Project Structure

```text
├── server.ts                          # Express server + secure Gemini API routes
├── index.html                         # Entry HTML with typography & metadata
├── src/
│   ├── App.tsx                        # Main dashboard, navigation & workspace
│   ├── index.css                      # Tailwind CSS v4 + academic prose styles
│   ├── types/
│   │   └── study.ts                   # Shared TypeScript interfaces & presets
│   └── components/
│       ├── AiChatView.tsx             # Multi-turn college tutor chatbot
│       ├── PomodoroTimer.tsx          # 25/5/15 Pomodoro study focus timer
│       ├── InteractiveMcqView.tsx     # 10/20/50 interactive MCQ exam player
│       ├── ExamGuideView.tsx          # Structured exam preparation guide viewer
│       ├── RevisionSheetView.tsx      # Quick revision + active-recall cards
│       └── MarkdownStudyView.tsx      # Academic Markdown renderer
├── .env.example                       # Environment variable template
├── package.json
└── README.md
```
