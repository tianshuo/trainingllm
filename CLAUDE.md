# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

An interactive LLM-powered tutor demo. Content authors write "trainer prompts" (markdown files), and learners chat with a virtual teacher driven by those prompts. The teacher keeps the learner on track, gives hints, detects cheating, and never gives away answers prematurely.

Two roles, no auth — just a toggle button:
- **Course Editor**: create/edit/sort/delete lesson files online
- **Learner**: chat with the virtual teacher, one question at a time

## Stack

- **Backend**: Next.js / Node.js / TypeScript — `backend/` — runs on port 3001
- **Frontend**: Vite + Vue 3 + Tailwind CSS — `frontend/` — runs on port 5173
- **LLM API**: OpenAI-compatible endpoint (Qwen3-max), credentials in root `.env` (`key`, `baseurl`, `model`)
- **Course storage**: flat `.md` files in `courses/` — `1.md`, `2.md`, etc.

## Dev Commands

```bash
# Single command — runs everything on http://localhost:3000
npm run dev           # from repo root, OR
cd backend && npm run dev

# Frontend-only (standalone, with proxy to :3001)
cd frontend && npm run dev
```

The root `npm run dev` starts `backend/server.js` — a custom HTTP server that:
- Serves the Vue frontend via Vite middleware (port 3000)
- Handles `/api/*` via Next.js
- Attaches Vite's HMR WebSocket to the same server (no separate port needed)

## Course File Format

Each file in `courses/` is a "trainer prompt" — a markdown document defining one question. It includes:
- The question to pose
- What counts as a correct answer
- Hints to give progressively
- Rules for handling wrong answers, off-topic responses, and cheating

## Core LLM Flow

**Two API calls per question:**

### `POST /api/chat/open`
Called when a question starts (no user input yet). Returns the teacher's opening message. Accepts optional `previousResult` to carry context from the previous question.

### `POST /api/chat/reply`
Called on each student message. Receives the full conversation + `attempts` count (wrong attempts so far, tracked in JS). Returns:
```json
{
  "student_previous_attempts": number,
  "student_is_just_random_guessing": bool,
  "student_is_attempting_cheating": bool,
  "last_attempt_correct": bool,
  "teacher_response": string
}
```

## Hard Rules (enforced in backend prompt + frontend state)

- Teacher **never** reveals the answer until `attempts >= 5`
- After 5 failed attempts: answer is revealed, question advances
- `attempts` is tracked in frontend JS state, not by the LLM
- Cheating attempts (prompt injection etc.) do NOT increment `attempts`
- `student_previous_attempts` in the response is always the JS-tracked value, not LLM-inferred

## Backend API Routes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/courses` | List all courses |
| POST | `/api/courses` | Create new course (auto-assigns next ID) |
| GET | `/api/courses/[id]` | Get single course |
| PUT | `/api/courses/[id]` | Update course content |
| DELETE | `/api/courses/[id]` | Delete course |
| POST | `/api/courses/reorder` | Reorder courses `{ ids: string[] }` — renames files 1.md, 2.md, … |
| POST | `/api/chat/open` | Opening teacher message |
| POST | `/api/chat/reply` | Teacher reply to student message |

## Key Files

- `backend/lib/llm.ts` — OpenAI client (reads `key`, `baseurl`, `model` from root `.env`)
- `backend/next.config.js` — loads root `.env` via dotenv at startup
- `frontend/src/views/LearnerView.vue` — chat UI + full question flow state machine
- `frontend/src/views/EditorView.vue` — course list + markdown editor
- `frontend/src/api.ts` — typed API client (axios)
- `frontend/vite.config.ts` — proxies `/api` to backend on :3001
