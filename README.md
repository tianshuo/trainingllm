# TrainingLLM

An interactive LLM-powered tutor that transforms markdown-based "trainer prompts" into personalized, conversational learning experiences.

## What It Does

TrainingLLM lets content authors write structured markdown files that define questions, hints, and guidance rules. An AI tutor then uses these prompts to teach learners through natural conversation—asking questions, providing progressive hints, detecting cheating, and never revealing answers prematurely.

**Two roles:**
- **Editor**: Create, edit, reorder, and delete lesson files (markdown)
- **Learner**: Chat with the virtual teacher through a series of questions

## Quick Start

```bash
# Install dependencies
npm install
cd backend && npm install
cd ../frontend && npm install

# Run everything on http://localhost:3000
cd .. && npm run dev
```

The dev server serves the Vue frontend with hot reload and proxies `/api/*` to the Next.js backend.

## Environment Setup

Create a `.env` file in the project root:

```
key=your-api-key
baseurl=https://api.openai.com/v1
model=gpt-4
```

Works with any OpenAI-compatible API (tested with Qwen3-max).

## Trainer Prompt Format

Each markdown file in `courses/` defines one question. Example:

```markdown
### Question
What is the primary factor that determines if a viewer keeps watching a video?

### Correct Answer
The "hook" — the first few seconds that grab attention. Accept: "hook", "first few seconds", "grabbing attention".

### Hints (give one at a time)
1. Think about your own scrolling behavior on TikTok...
2. Platforms measure scroll-away rate in the first seconds...
3. Starts with H — a fisherman uses one to catch fish.

### Wrong Answer Guidance
- If they say "thumbnail": Good instinct, but that's before they click...
- If they say "quality": Viral videos can be shot on phones...

### After Correct Answer
Great! The hook is crucial. Now let's look at what makes a good hook...
```

The AI tutor reads this as its instruction set—the learner never sees the raw prompt.

## Core Features

### Two-Pass LLM Design

1. **Opening Call** (`POST /api/chat/open`) — Called when a question starts. AI generates an engaging opening without revealing the answer.

2. **Reply Call** (`POST /api/chat/reply`) — Called on each student message. Returns structured response:
   ```json
   {
     "student_previous_attempts": 2,
     "student_is_just_random_guessing": false,
     "student_is_attempting_cheating": false,
     "last_attempt_correct": false,
     "teacher_response": "Not quite. Here's a hint: think about..."
   }
   ```

### Hard Rules (Application-Enforced)

- Answer is **never revealed** until 5 failed attempts
- Cheating attempts (prompt injection) don't count toward attempts
- After 5 failures, the answer is force-revealed
- Progress is tracked in application state, not by the LLM

This ensures the AI cannot be manipulated into skipping content or giving away answers prematurely.

## Tech Stack

| Layer | Technology |
|-------|------------|
| Backend | Next.js + TypeScript (port 3001) |
| Frontend | Vite + Vue 3 + Tailwind CSS (port 5173) |
| Dev Server | Custom Node server (port 3000) |
| LLM | OpenAI-compatible API |
| Storage | Flat `.md` files |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/courses` | List all courses |
| POST | `/api/courses` | Create new course |
| GET | `/api/courses/[id]` | Get single course |
| PUT | `/api/courses/[id]` | Update course |
| DELETE | `/api/courses/[id]` | Delete course |
| POST | `/api/courses/reorder` | Reorder courses |
| POST | `/api/chat/open` | Opening teacher message |
| POST | `/api/chat/reply` | Teacher reply to student |

## Inspiration

This project was inspired by [MarkdownFlow](https://markdownflow.ai/) — the idea that you can "write once, deliver personally." MarkdownFlow demonstrates how markdown-based content can transform into adaptive, personalized experiences. TrainingLLM applies this principle to education: authors write trainer prompts once in plain markdown, and every learner receives a personalized, adaptive tutoring session.

## Why This Matters

**Unlike a quiz:** Tests recall in isolation. TrainingLLM develops understanding through guided conversation.

**Unlike a general AI tutor:** Can wander off-topic or be manipulated. TrainingLLM's AI is constrained by human-written trainer prompts—the AI supplies the voice, the expert supplies the curriculum.

**The pattern generalizes:** Any knowledge domain can be turned into trainer prompts. The author writes in plain language; the AI handles the pedagogy.

## Project Structure

```
trainingLLM/
├── backend/           # Next.js API routes + LLM client
│   ├── lib/llm.ts     # OpenAI client
│   └── pages/api/     # REST endpoints
├── frontend/          # Vue 3 app
│   └── src/views/
│       ├── EditorView.vue   # Course management UI
│       └── LearnerView.vue  # Chat interface
├── courses/           # Trainer prompt markdown files
└── .env               # API credentials
```

## License

MIT
