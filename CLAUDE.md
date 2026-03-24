# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

An interactive LLM-powered tutor system. Content authors write "trainer prompts" (markdown files), and learners chat with a virtual teacher driven by those prompts. The teacher keeps the learner on track, gives hints, detects cheating, and never gives away answers prematurely.

Three roles with auth:
- **Admin**: login with username/password (from `data/admins.json`), manage learners, monitor progress in real-time, view chat logs
- **Course Editor**: admin sub-view for creating/editing/sorting/deleting lesson files
- **Learner**: login with invite code, chat with the virtual teacher, progress saved across sessions, readonly when finished

## Stack

- **Backend**: Next.js / Node.js / TypeScript — `backend/` — runs on port 3001
- **Frontend**: Vite + Vue 3 + Tailwind CSS + Vue Router — `frontend/` — runs on port 5173
- **LLM API**: OpenAI-compatible endpoint (Qwen3-max), credentials in root `.env` (`key`, `baseurl`, `model`)
- **Course storage**: nested `.md` files in `courses/lesson-{id}/question-{id}.md`
- **User data**: JSON files in `data/` (admins.json, users.json, progress/{userId}.json)
- **Real-time**: WebSocket on `/ws/admin` for live learner monitoring
- **Auth**: Token-based (in-memory), issued on login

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
- Attaches Vite's HMR WebSocket to the same server
- Attaches admin WebSocket on `/ws/admin`

## Auth System

- Admins: credentials in `data/admins.json` (array of `{username, password, name}`)
- Learners: login with invite code, managed by admins via `/api/users`
- Tokens: in-memory Map, included as `Authorization: Bearer <token>` header
- Routes: `/login`, `/learn` (learner), `/admin` (dashboard), `/admin/editor` (content editing)

## Course File Format

Each file in `courses/lesson-{id}/` is a "trainer prompt" — a markdown document defining one question. It includes:
- The question to pose
- What counts as a correct answer
- Hints to give progressively
- Rules for handling wrong answers, off-topic responses, and cheating

## Core LLM Flow

Uses an agentic loop with structured tools (evaluateAnswer, updateUserState, advanceToNode, generateResponse, escalateError). The agent loop:
1. Receives system prompt with FSM state + trainer prompt + learner name
2. Calls tools to evaluate, update state, and generate responses
3. Server-side answer checking overrides LLM if needed
4. Hints are safety-checked to not reveal answers

### `POST /api/chat/open`
Called when a question starts. Returns teacher's opening message. Supports session resume for returning learners.

### `POST /api/chat/reply`
Called on each student message. Saves progress for authenticated learners. Broadcasts updates to admin WebSocket.

## Hard Rules (enforced in backend prompt + frontend state)

- Teacher **never** reveals the answer until max attempts exhausted
- Cheating attempts (prompt injection etc.) do NOT increment `attempts`
- Attempt counting is server-side in the FSM, not LLM-inferred
- Completed courses are readonly — learners cannot send new messages

## Backend API Routes

### Auth
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/admin-login` | Admin login (username + password) |
| POST | `/api/auth/learner-login` | Learner login (invite code) |
| GET | `/api/auth/me` | Get current user info |

### User Management (Admin only)
| Method | Path | Description |
|--------|------|-------------|
| GET/POST | `/api/users` | List / create learners |
| GET/DELETE | `/api/users/[id]` | Get / delete learner |

### Admin Dashboard
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/learners` | All learner progress overview |
| GET | `/api/admin/learners/[id]` | Learner detail + chat logs |

### Progress (Learner)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/progress` | Get own progress |
| POST | `/api/progress/update` | Update lesson/question position |

### Lessons, Questions, Chat, FSM, Media
(See README.md for full list)

## Key Files

- `backend/server.js` — Custom HTTP server (Vite + Next.js + WebSocket)
- `backend/lib/auth.ts` — Auth, user management, progress persistence
- `backend/lib/ws.ts` — WebSocket broadcast to admin clients
- `backend/lib/agent/agentLoop.ts` — Agentic tutor loop (accepts learnerName)
- `backend/lib/fsm/userFsmManager.ts` — Session & FSM state management
- `backend/lib/llm.ts` — OpenAI client
- `frontend/src/auth.ts` — Auth state (localStorage + reactive)
- `frontend/src/router.ts` — Vue Router (login/learn/admin/editor)
- `frontend/src/views/LoginView.vue` — Invite code + admin login
- `frontend/src/views/LearnerView.vue` — Chat UI (resume, readonly)
- `frontend/src/views/AdminView.vue` — Dashboard + user mgmt + chat logs
- `frontend/src/views/EditorView.vue` — Lesson/question editor
- `frontend/src/api.ts` — Typed API client with auth interceptor
