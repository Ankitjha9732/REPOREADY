<div align="center">

<img src="./brand/repoready-lens-wordmark-dark.png" alt="RepoReady" width="280" />

### Know your code before you defend it.

RepoReady analyzes your GitHub repositories and turns them into interview-ready material — a project understanding report, an interactive architecture X-Ray, tailored project-defense questions, and a prioritized study plan grounded in your actual source code.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-repoready--beryl.vercel.app-7c3aed?style=for-the-badge)](https://repoready-beryl.vercel.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Express](https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

</div>

---

## Features

- **GitHub OAuth Sign-In** — Secure server-side sessions persisted in MongoDB, OAuth `state` CSRF verification, and encrypted GitHub tokens at rest.
- **Repository Browser** — Search, sort, and filter your repositories. Requests least-privilege `public_repo` scope by default, with explicit opt-in for private repositories.
- **Deep Repository Analysis** — Inspects the actual repository tree while skipping sensitive files, lock files, and build artifacts to map tech stack, architecture, data flows, and risks.
- **Interactive Project X-Ray** — Visual breakdown of key files, architecture, knowledge gaps, and likely interview attack points with a readiness score.
- **Project Defense (Mock Interview)** — Generates repository-specific technical questions and evaluates your answers with actionable feedback.
- **Prioritized Preparation Plan** — Builds a focused study plan tailored to the time you have before an interview.
- **Multi-Provider AI Layer** — Supports **Gemini**, **Groq**, and **OpenAI** behind a provider-independent service with failover and schema validation.
- **Responsive Dark & Light UI** — Built with React 19, Tailwind CSS v4, Framer Motion, and code-split routes.

---

## How It Works

```text
1. Connect GitHub   ──▶  Sign in with least-privilege GitHub OAuth
2. Pick a Repo      ──▶  Choose any public (or opt-in private) repository
3. Analyze Code     ──▶  Map stack, architecture, key files & data flows
4. Explore X-Ray    ──▶  Review gaps, risks & interview readiness score
5. Defend & Prepare ──▶  Practice tailored Q&A with a time-boxed study plan
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router v7, TanStack Query, Axios, Framer Motion |
| **Backend** | Node.js 20+, Express 4 (ES modules), Passport (`passport-github2`), Express Session, Zod |
| **Database** | MongoDB with Mongoose & `connect-mongo` |
| **AI Providers** | Google Gemini, Groq, OpenAI |

---

## Project Structure

```text
RepoReady/
├── frontend/     # React 19 + Vite client
├── backend/      # Express 4 REST API
├── brand/        # Official logo marks & wordmarks
├── ARCHITECTURE.md
├── DESIGN.md
└── SECURITY.md
```

---

## Local Setup

### Prerequisites

- **Node.js 20+** and **npm**
- **MongoDB** (local or hosted)
- A **GitHub OAuth App** (callback: `http://localhost:5002/api/auth/github/callback`)
- At least one AI provider API key (`GEMINI_API_KEY`, `GROQ_API_KEY`, or `OPENAI_API_KEY`)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Fill in the values in `backend/.env` (database URI, GitHub OAuth credentials, session secret, encryption key, and at least one AI API key). The API runs at `http://localhost:5002`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The frontend runs at `http://localhost:5173`.

---

## Scripts

| Directory | Command | Description |
| --- | --- | --- |
| `backend/` | `npm run dev` | Start API in watch mode |
| `backend/` | `npm start` | Start API in production mode |
| `backend/` | `npm run test:security` | Run security & session regression checks |
| `frontend/` | `npm run dev` | Start Vite dev server |
| `frontend/` | `npm run build` | Build production bundle |
| `frontend/` | `npm run lint` | Lint frontend with `oxlint` |

---

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — system design and data flow
- [DESIGN.md](./DESIGN.md) — design system and UI conventions
- [SECURITY.md](./SECURITY.md) — security model and hardening notes
