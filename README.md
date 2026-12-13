# MindStream Connect

**MindStream Connect** is an AI-powered student productivity dashboard and global peer-collaboration prototype built with React, TypeScript, Express, and the Google Gemini API (`@google/genai`). It unifies task planning, scheduling, Pomodoro focus tracking, conversational AI task orchestration, neural Read Aloud, and academic peer discovery in a responsive workspace designed for both desktop and mobile viewports.

---

## Table of Contents

- [The Problem MindStream Connect Addresses](#the-problem-mindstream-connect-addresses)
- [Main Features](#main-features)
- [Real Gemini-Powered Features vs. Locally Simulated Demo Features](#real-gemini-powered-features-vs-locally-simulated-demo-features)
- [How Google Gemini API Is Integrated](#how-google-gemini-api-is-integrated)
- [Technical Architecture Overview](#technical-architecture-overview)
- [Frontend and Backend Technologies](#frontend-and-backend-technologies)
- [AI Companion & Function-Calling Capabilities](#ai-companion--function-calling-capabilities)
- [Gemini-Powered Student Matchmaker](#gemini-powered-student-matchmaker)
- [Local Demo Authentication & `localStorage` Persistence](#local-demo-authentication--localstorage-persistence)
- [Installation & Local Development](#installation--local-development)
- [Environment Variables & Securing `MINDSTREAM_GEMINI_KEY`](#environment-variables--securing-mindstream_gemini_key)
- [Known Prototype Limitations](#known-prototype-limitations)
- [Credits & Project Information](#credits--project-information)

---

## The Problem MindStream Connect Addresses

Students routinely manage coursework across disconnected tools—separate to-do lists, static calendars, standalone timers, isolated study notes, and fragmented chat channels. That fragmentation creates planning friction and makes it harder to turn upcoming deadlines into actionable study sessions or discover peers working on overlapping academic topics.

MindStream Connect brings structured task scheduling, focus timers, natural-language AI study assistance, and interest-based collaborator matching into a single workspace so students can organize deadlines, ask an AI companion to update their schedule directly, listen to study explanations aloud, and explore discipline communities without leaving the app.

---

## Main Features

- **Workspace Dashboard**: At-a-glance overview of tasks due today, cumulative study hours, completion ratio, study streak, upcoming deadlines, and a quick prompt launcher for the AI Companion.
- **Task Planner**: Full client-side CRUD for study tasks with priority (`low`, `medium`, `high`), status (`pending`, `progress`, `completed`), due dates (`YYYY-MM-DD`), notes, pending/completed filters, and recurring schedules (`none`, `daily`, `weekly`, `biweekly`, `monthly`) that automatically generate the next occurrence upon completion.
- **Academic Calendar**: Synchronized **Month** and **Week** views highlighting task due dates, overdue counts, and a selected-day task list.
- **Focus Timer**: Pomodoro-style countdown timer with `15`, `25`, `45`, and `60`-minute duration presets, study category tags (`Deep Focus`, `Essay Writing`, `Exam Drills`, `Coding Session`), start/pause/reset/skip controls, and local session tracking.
- **AI Study Companion & Read Aloud**:
  - Multi-conversation Markdown chat (`react-markdown`, `remark-gfm`, `rehype-sanitize`, `rehype-highlight`) with syntax-highlighted code blocks and copy buttons.
  - Server-side Gemini function calling to inspect, prioritize, create, update, complete, and safely delete tasks.
  - Dedicated **Reader Mode** ("Paste & Read Aloud") plus per-message Read Aloud playback using Gemini TTS with chunk prefetching, voice selection (`Kore`, `Zephyr`, `Puck`, `Charon`, `Fenrir`), playback speed adjustment, and automatic browser `window.speechSynthesis` fallback.
  - Browser-based **Voice-to-Text** dictation (`SpeechRecognition` / `webkitSpeechRecognition`) in the AI composer, task forms, and direct message composer.
- **Connect Hub**:
  - Five academic communities (`AI & Machine Learning`, `Software Engineering`, `Entrepreneurship & Startups`, `Academic Research`, `UI/UX & Product Design`).
  - Community post feed with category filtering, latest/most-liked sorting, likes, comments, and local post publishing.
  - Student Discovery directory featuring 8 international demo profiles with search, discipline filters, and profile inspection modals.
  - Gemini-powered **AI Collaborator Matchmaker** recommending peers from the student's active task subjects, interests, student level, and joined communities.
- **Direct Messages**: Responsive two-pane desktop and mobile drill-down messaging view with unread counts, search, voice dictation, and conversation management.
- **Multilingual & Theme Support**: UI localization in **English (`en`)**, **Bahasa Indonesia (`id`)**, **Español (`es`)**, **Français (`fr`)**, and **Deutsch (`de`)**, plus persistent **Dark** and **Light** themes and responsive desktop sidebar / mobile bottom navigation (`AppShell`).

---

## Real Gemini-Powered Features vs. Locally Simulated Demo Features

To keep code review transparent, the table below separates capabilities backed by live Google Gemini API calls from features that are intentionally simulated locally in the browser for this prototype.

| Feature | Execution Mode | Backing Implementation |
| --- | --- | --- |
| **AI Companion Chat & Study Q&A** | **Real Google Gemini API** | Server-side `POST /api/gemini/chat` (`gemini-4-hydrogen`) |
| **AI Task Function Calling** (`list`, `organize`, `create`, `update`, `complete`, `delete`) | **Real Gemini Tool Decisions** + **Local State Execution** | Gemini selects and invokes tool declarations on Express; validated operations return to the React client and update `localStorage` |
| **AI Collaborator Matchmaker** | **Real Google Gemini API** | Server-side `POST /api/gemini/recommend-students` (`gemini-4-hydrogen` structured JSON output) |
| **Neural Read Aloud (TTS)** | **Real Google Gemini API** (with browser fallback) | Server-side `POST /api/gemini/tts` (`gemini-3.8-flash-lite-tts`), falling back to browser `window.speechSynthesis` if unavailable |
| **Voice-to-Text Dictation** | **Browser Native API** (no Gemini) | Client-side Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) |
| **User Accounts & Login** | **Locally Simulated** | Client-side `AuthContext` storing SHA-256 hashed demo/local credentials in `localStorage` / `sessionStorage` |
| **Tasks, Focus Sessions & Chat History** | **Locally Persisted** | Browser `localStorage` keyed per user (seeded initially from `src/data.ts`) |
| **Connect Hub Feed, Communities & Profiles** | **Locally Simulated** | 8 static fictional `DEMO_STUDENTS` and seeded posts (`src/data/connectData.ts`); user posts, likes, comments, and connections save only in `localStorage` |
| **Direct Messaging (`MessagesView`)** | **Locally Simulated** | Pre-seeded sample demo threads and local user messages saved in `localStorage`; there are no WebSockets, backend database, or live peer replies |

---

## How Google Gemini API Is Integrated

All Google Gemini calls run exclusively on the Node.js / Express backend (`server.ts`, `server/taskTools.ts`, `server/connectRecommender.ts`, `server/tts.ts`) using the official `@google/genai` SDK (`^3.9.0`). The API key is read from `process.env.MINDSTREAM_GEMINI_KEY` on the server and is never bundled into or exposed to the frontend.

### Backend API Endpoints

| Method & Route | Model Used | Purpose & Key Configuration |
| --- | --- | --- |
| `POST /api/gemini/chat` | `gemini-4-hydrogen` | Conversational Study Companion with current local date awareness, up to 5 sequential function-calling rounds, and automatic retry (up to 3 retries, 2s delay) on `503` transient errors. |
| `POST /api/gemini/recommend-students` | `gemini-4-hydrogen` | Structured JSON peer recommendations (`responseMimeType: "application/json"` with strict `responseSchema`) matching the user against normalized `DEMO_STUDENTS` profiles. |
| `POST /api/gemini/tts` | `gemini-3.8-flash-lite-tts` | Converts text chunks (up to 2,500 characters per request) into base64 audio via `v1beta` `responseModalities: ["AUDIO"]` and `prebuiltVoiceConfig`. |
| `GET /api/health` | — | Simple server health check returning `{ "status": "ok" }`. |

---

## Technical Architecture Overview

MindStream Connect runs as a unified Node.js/Express application binding to `0.0.0.0` on `process.env.PORT` (defaulting to `3000` locally, `8080` in Cloud Run via `Dockerfile`):

```text
+-------------------------------------------------------------------+
|                     Browser (React 19 + Vite SPA)                 |
|                                                                   |
|  AuthContext (local SHA-256)     localStorage / sessionStorage    |
|  App.tsx / ConnectHub / Messages / ReadAloud / VoiceToText        |
+-------------------------------+-----------------------------------+
                                |
                    HTTP JSON (/api/gemini/*)
                                |
+-------------------------------v-----------------------------------+
|                   Express Server (server.ts :PORT)                |
|                                                                   |
|  - Dev: Vite middlewareMode       - Prod: Static dist/ + SPA      |
|  - POST /api/gemini/chat          -> server/taskTools.ts          |
|  - POST /api/gemini/recommend-students -> server/connectRecommender.ts
|  - POST /api/gemini/tts           -> server/tts.ts                |
|  - Reads process.env.MINDSTREAM_GEMINI_KEY (never exposed to browser)|
+-------------------------------+-----------------------------------+
                                |
                   @google/genai SDK (HTTPS)
                                |
+-------------------------------v-----------------------------------+
|                        Google Gemini API                          |
|      gemini-4-hydrogen       |        gemini-3.8-flash-lite-tts   |
+-------------------------------------------------------------------+
```

- **Development Mode (`NODE_ENV !== "production"`)**: `server.ts` dynamically loads Vite in `middlewareMode: true` and attaches it directly to Express after API routes.
- **Production Mode (`NODE_ENV === "production"` or running `dist/server.cjs`)**: Express serves compiled static assets from `dist/` with an SPA fallback to `dist/index.html`, blocks direct `/server.cjs*` downloads, and routes `/api/*` exclusively to backend handlers. A multi-stage `Dockerfile` is included for Cloud Run deployments.
- **Database Note**: `@supabase/supabase-js` is listed in `package.json` dependencies from earlier scaffolding, while `src/lib/supabase.ts` explicitly sets `isSupabaseConfigured = false` and `supabase = null` so the application runs completely self-contained with zero external database setup.

---

## Frontend and Backend Technologies

### Frontend
- **React** (`^19.0.1`) & **TypeScript** (`~5.8.2`)
- **Vite** (`^6.2.3`) with `@vitejs/plugin-react`
- **Tailwind CSS v4** (`@tailwindcss/vite` `^4.1.14`)
- **Motion / Framer Motion** (`motion` `^12.23.24`, `framer-motion` `^12.41.0`) for transitions and modals
- **Lucide React** (`^0.546.0`) for UI iconography
- **Safe Markdown Rendering**: `react-markdown` (`^10.1.0`), `remark-gfm`, `rehype-sanitize`, and `rehype-highlight` with `skipHtml={true}` and URL protocol filtering (`http:`, `https:`, `mailto:`, `#`, `/`) in `src/components/MarkdownMessage.tsx`

### Backend & Tooling
- **Node.js** + **Express** (`^4.21.2`)
- **Google GenAI SDK** (`@google/genai` `^3.9.0`)
- **dotenv** (`^17.2.3`) for local `.env` loading
- **tsx** (`^4.21.0`) for running `server.ts` in development
- **esbuild** (`^0.25.0`) for bundling `server.ts` to `dist/server.cjs`

---

## AI Companion & Function-Calling Capabilities

The AI Study Companion (`server/taskTools.ts`) declares 7 structured Gemini function tools so the assistant can inspect and manipulate the student's active task list inside natural conversation:

1. `list_tasks` — Filters tasks by `status` (`all`, `pending`, `progress`, `completed`), `priority`, `timeframe` (`all`, `overdue`, `today`, `upcoming`), `recurrence`, or `searchQuery`, with optional sorting by due date or priority.
2. `organize_tasks` — Ranks incomplete tasks deterministically by urgency (`overdue` -> `today` -> `upcoming`) and priority (`high` -> `medium` -> `low`) to produce a concrete study action plan.
3. `create_task` — Validates inputs (`title`, `subject`, `YYYY-MM-DD` due date, `priority`, `recurrence`, `notes`) and queues a new task creation operation.
4. `update_task` — Validates an existing `taskId` against the client's task snapshot and updates title, subject, due date, priority, status, notes, or recurrence (including automatic next-occurrence creation when marked `completed`).
5. `complete_task` — Marks a task `completed` (`completedPercent: 100`) and schedules the next recurring date if applicable.
6. `request_delete_task` — First step of deletion: validates the target task and returns a `pendingDelete` confirmation payload instead of deleting immediately.
7. `confirm_delete_task` — Second step of deletion, protected by server-side guards:
   - Requires `pendingDeleteTaskId` from the active confirmation prompt to match `taskId`.
   - Verifies explicit confirmation language and absence of cancellation language in the user's reply before emitting a `delete` operation.

Executed operations are returned alongside the model's final Markdown response and applied by the React frontend to state and `localStorage`.

---

## Gemini-Powered Student Matchmaker

Implemented in `server/connectRecommender.ts` and exposed at `POST /api/gemini/recommend-students`:

- **Inputs**: User's entered study interests, student level, active task subjects, joined community names, and the normalized list of 8 `DEMO_STUDENTS` profiles.
- **Structured Output**: Uses Gemini `responseSchema` to guarantee a JSON payload containing a concise `summary` and 3–4 qualitative `recommendations`, each with `studentId`, `explanation`, `sharedTopics`, and a `suggestedStarter` icebreaker message.
- **Guardrails**:
  - Filters out any hallucinated `studentId` not present in the submitted `DEMO_STUDENTS` set.
  - Explicitly instructs the model never to invent numeric compatibility percentages or scores (and documents qualitative matching only).

---

## Local Demo Authentication & `localStorage` Persistence

Authentication in `src/context/AuthContext.tsx` operates entirely locally in the browser so reviewers can test every feature without configuring an external identity provider:

- **One-Click Competition Demo**: Signs in immediately as a pre-seeded demo student (`Alex Rivera`, `demo@mindstream.edu`).
- **Local Sign Up & Sign In**: Registers accounts locally and hashes passwords client-side using Web Crypto (`crypto.subtle.digest('SHA-256', ...)`) before storing records in `localStorage`.
- **Disabled External Auth**: `signInWithGoogle` and `resetPassword` intentionally throw descriptive demo-mode notices instead of calling external auth servers.

### Browser Storage Keys

| Key Pattern | Scope | Contents |
| --- | --- | --- |
| `mindstream_local_users` | `localStorage` | Locally registered demo accounts & SHA-256 password hashes |
| `mindstream_local_session` | `localStorage` / `sessionStorage` | Current local session (persisted across reloads when "Remember Me" is enabled) |
| `mindstream_tasks_<userId>` | `localStorage` | User task list |
| `mindstream_sessions_<userId>` | `localStorage` | Completed focus timer sessions |
| `mindstream_streak_<userId>` | `localStorage` | Study streak day count |
| `mindstream_connect_v1_<userId>` | `localStorage` | Joined communities, connections, posts, comments, unread counts, and local DM threads |
| `mindstream_conversations` / `mindstream_active_conv_id` | `localStorage` | AI Companion conversation threads and active selection |
| `mindstream_dark_mode` / `mindstream_language` | `localStorage` | Theme preference and UI language (`en`, `id`, `es`, `fr`, `de`) |
| `mindstream_onboarding_completed` | `localStorage` | Tracks whether onboarding slides were viewed or skipped |
| `mindstream_tts_voice` / `mindstream_tts_speed` | `localStorage` | Preferred Read Aloud voice and playback rate |

---

## Installation & Local Development

### Prerequisites

- **Node.js** `20+` (or `22+` recommended)
- **npm**
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### Setup Steps

1. **Clone the repository and install dependencies**:
   ```bash
   git clone <your-repository-url>
   cd <repository-folder>
   npm install
   ```

2. **Create your local environment file**:
   ```bash
   cp .env.example .env
   ```

3. **Add your Gemini API key to `.env`**:
   ```env
   MINDSTREAM_GEMINI_KEY="your-actual-gemini-api-key"
   APP_URL="http://localhost:3000"
   NODE_ENV="development"
   ```

4. **Start the development server** (runs Express + Vite middleware on port `3000`):
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

### Verification & Production Build Commands

```bash
# TypeScript typecheck
npm run lint

# Build frontend (dist/) and bundle server (dist/server.cjs)
npm run build

# Run the production bundle
NODE_ENV=production npm start
```

---

## Environment Variables & Securing `MINDSTREAM_GEMINI_KEY`

`.env.example` contains variable names and safe placeholders only:

| Variable | Required | Where Used | Purpose |
| --- | --- | --- | --- |
| `MINDSTREAM_GEMINI_KEY` | **Yes** (for AI Chat, Matchmaker, and Gemini TTS) | Server only (`server.ts`, `server/tts.ts`) | Authenticates server-side requests via `@google/genai`. |
| `APP_URL` | Optional | Runtime configuration | Public base URL when deployed behind a proxy or hosted domain. |
| `NODE_ENV` | Optional | Server only (`server.ts`) | Switches between Vite dev middleware and static `dist/` serving (`production`). |
| `PORT` | Optional | Server only (`server.ts`) | HTTP port to bind on `0.0.0.0` (defaults to `3000` locally; set automatically by Cloud Run). |

### Security Practices

- **Keep `MINDSTREAM_GEMINI_KEY` server-side**: Never prefix it with `VITE_` and never reference it in `src/` files or `vite.config.ts` `define` blocks. Vite exposes any `VITE_*` variable to browser bundles.
- **Never commit `.env`**: `.gitignore` excludes `.env`, `.env.*`, and `.env*.local` while keeping `.env.example` tracked. Verify `git status` before pushing.
- **No external client secrets**: Because external database and OAuth flows are disabled in demo mode, no database credentials or OAuth client secrets are needed or stored in the repository.

---

## Known Prototype Limitations

- **Single-Browser `localStorage` Persistence**: Tasks, chat histories, focus logs, community posts, and messages are stored per browser profile in `localStorage`. Clearing browser data resets state, and data does not sync across devices.
- **Locally Simulated Direct Messaging**: `MessagesView` displays seeded sample messages and records outgoing messages locally in `localStorage`. There is no WebSocket server, push transport, or automated/remote reply from other users.
- **Static Demo Student Directory**: The 8 peer profiles (`DEMO_STUDENTS`) and initial community posts in `src/data/connectData.ts` are fictional static demo records rather than live student accounts.
- **Local Demo Authentication**: `AuthContext` performs client-side SHA-256 hashing in `localStorage` solely to demonstrate user separation and login flows locally. It is not a production identity provider and should not be used to protect sensitive user data in multi-user deployments.
- **Browser Speech API Variance**: Voice-to-Text (`useVoiceToText`) and fallback speech synthesis depend on browser support for `SpeechRecognition` / `window.speechSynthesis` and microphone permissions.
- **Unused Scaffolding Dependency**: `@supabase/supabase-js` remains in `package.json` while `src/lib/supabase.ts` exports a disabled stub (`supabase = null`).
- **No Automated Rate Limiting on `/api/gemini/*`**: Express endpoints validate payloads and reject missing keys cleanly, but public multi-user hosting should add authentication middleware and per-IP rate limiting before exposing a shared `MINDSTREAM_GEMINI_KEY`.

---

## Credits & Project Information

- **Application**: MindStream Connect — AI Productivity & Global Collaboration Prototype
- **License**: `Apache-2.0`
- **Built With**: React, TypeScript, Vite, Tailwind CSS, Express, Google Gemini API (`@google/genai`), Lucide Icons, Motion, React Markdown, Remark GFM, and Rehype Sanitize/Highlight.
