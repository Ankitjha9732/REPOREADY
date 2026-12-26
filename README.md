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

## Table of Contents

- [Why RepoReady?](#why-repoready)
- [Features](#features)
- [How It Works](#how-it-works)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Local Setup](#local-setup)
- [GitHub OAuth Scopes](#github-oauth-scopes)
- [Scripts](#scripts)
- [Security](#security)
- [Deployment](#deployment)
- [Documentation](#documentation)

---

## Why RepoReady?

In technical interviews, recruiters and engineers don't just ask *what* you built — they ask *why* you structured it that way, *how* data flows through it, and *what* breaks under edge cases. RepoReady inspects the actual codebase (not just the README) so you can walk into interviews ready to defend every decision.

---

## Features

- **GitHub OAuth Sign-In** — Secure server-side sessions backed by MongoDB (`connect-mongo`), CSRF `state` verification, and AES-256-GCM encryption for GitHub tokens at rest.
- **Repository Browser** — Search, sort, and filter your GitHub repositories. Requests least-privilege `public_repo` scope by default, with explicit opt-in for private repositories.
- **Deep Repository Analysis** — Traverses the repository tree and filters out sensitive files, lock files, and build artifacts before detecting tech stack, dependencies, architecture, data flows, risks, and important files.
- **Interactive Project X-Ray** — Visual breakdown of architecture, key files, knowledge map, knowledge gaps, and likely interview attack points with a readiness score.
- **Project Defense (Mock Interview)** — Generates repository-specific technical questions and evaluates your answers with actionable feedback.
- **Prioritized Preparation Plan** — Builds a focused study plan scaled to the hours you have before your interview.
- **Provider-Independent AI Layer** — Supports **Gemini**, **Groq**, and **OpenAI** with automatic failover, strict Zod schema validation of AI responses, and per-user daily usage caps.
- **Responsive Dark & Light UI** — Built with Tailwind CSS v4, Framer Motion, code-split routes, and accessible design-system primitives.

---

## How It Works

```text
1. Connect GitHub   ──▶  Authenticate via GitHub OAuth (least-privilege scopes)
2. Pick a Repo      ──▶  Choose any public (or opt-in private) repository
3. Analyze Code     ──▶  Backend inspects tree, stack, architecture & data flows
4. Explore X-Ray    ──▶  Review key files, risks, gaps & readiness score
5. Defend & Prepare ──▶  Practice tailored interview Q&A + time-boxed study plan
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite, JavaScript (JSX), Tailwind CSS v4, React Router v7, TanStack Query, Axios, Framer Motion |
| **Backend** | Node.js 20+, Express 4 (ES modules), Passport (`passport-github2`), Express Session, Zod |
| **Database** | MongoDB Atlas / Mongoose (`readydb`), `connect-mongo` session store |
| **AI Providers** | Google Gemini, Groq, OpenAI (provider-independent orchestrator with failover) |
| **Deployment** | Vercel (frontend) & Render (backend) |

---

## Project Structure

```text
RepoReady/
├── frontend/                 # React 19 + Vite client
│   ├── vercel.json           # SPA fallback & /api proxy rewrite
│   └── src/
│       ├── components/       # UI primitives, landing sections, navbar, brand
│       ├── config/           # API base URL resolution (VITE_BACKEND_URL)
│       ├── hooks/            # useAuth, useTheme, useGithubStars, etc.
│       ├── layouts/          # MarketingLayout & AppLayout
│       ├── pages/            # Landing, Login, Dashboard, Repositories,
│       │                     # Analysis, X-Ray, Interview, Preparation, 404
│       ├── routes/           # Code-split React Router config + ProtectedRoute
│       └── services/         # Credentialed Axios client & expiry handling
│
├── backend/                  # Express 4 REST API
│   ├── scripts/              # Security regression suite & token migration
│   └── src/
│       ├── config/           # Zod env validation & Passport GitHub strategy
│       ├── controllers/      # Auth, repository, interview, preparation
│       ├── middleware/       # Session, auth, originCheck, sanitize, rateLimit,
│       │                     # validate, aiQuota, errorHandler
│       ├── models/           # User, Repository, ProjectAnalysis, AiUsage
│       ├── routes/           # /api/auth, /api/repositories, /api/interview,
│       │                     # /api/preparation
│       ├── services/         # GitHub client, analysis engine, AI orchestrator
│       ├── utils/            # Token crypto, ownership checks, analysis lock,
│       │                     # return path validation, safe error logging
│       ├── validation/       # Strict Zod request schemas
│       └── app.js            # Express bootstrap & graceful shutdown
│
├── brand/                    # Official dark/light logo marks & wordmarks
├── ARCHITECTURE.md           # System design & data flow
├── DEPLOYMENT.md             # Production deployment checklist
├── DESIGN.md                 # Design system & UI conventions
└── SECURITY.md               # Security model & regression checks
```

---

## API Reference

### Auth
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/auth/github/login` | Start GitHub OAuth flow |
| `GET` | `/api/auth/github/callback` | GitHub OAuth callback & session creation |
| `GET` | `/api/auth/me` | Return currently authenticated user (`401` if signed out) |
| `POST` | `/api/auth/logout` | Destroy server session and clear cookie |

### Repositories
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/repositories` | List authenticated user's GitHub repositories |
| `GET` | `/api/repositories/:id/analysis` | Get latest analysis for a repository |
| `POST` | `/api/repositories/:id/analyze` | Run deep repository analysis |

### Interview (Project Defense)
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/interview/:id/questions` | Generate repository-grounded interview questions |
| `POST` | `/api/interview/:id/evaluate` | Evaluate an answer and return feedback |

### Preparation
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/preparation/:id/plan` | Fetch saved preparation plan |
| `POST` | `/api/preparation/:id/plan` | Generate a prioritized preparation plan |

### Health
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | API health status |

---

## Local Setup

### Prerequisites

- **Node.js 20+** and **npm**
- **MongoDB** (local instance or MongoDB Atlas)
- A **GitHub OAuth App** (callback URL: `http://localhost:5002/api/auth/github/callback`)
- At least one AI provider API key (`GEMINI_API_KEY`, `GROQ_API_KEY`, or `OPENAI_API_KEY`)

### 1. Clone the repository

```bash
git clone https://github.com/Ankitjha9732/REPOREADY.git
cd REPOREADY
```

### 2. Backend

```bash
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env` and configure:

- `MONGODB_URI` — MongoDB connection string (`readydb`)
- `GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET` — from your GitHub OAuth App
- `GITHUB_CALLBACK_URL` — `http://localhost:5002/api/auth/github/callback`
- `FRONTEND_URL` — `http://localhost:5173`
- `CORS_ORIGIN` — `http://localhost:5173` (supports comma-separated origins, no wildcards)
- `SESSION_SECRET` — at least 32 random characters in production
- `TOKEN_ENC_KEY` — 32-byte key (64 hex chars or base64) used to encrypt GitHub tokens at rest:

  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

- At least one of `GEMINI_API_KEY`, `GROQ_API_KEY`, or `OPENAI_API_KEY`

If migrating existing plaintext tokens after enabling `TOKEN_ENC_KEY`:

```bash
npm run migrate:encrypt-tokens
```

Start the API (runs on `http://localhost:5002`):

```bash
npm run dev
```

> `npm run dev` uses Node's `--watch` flag for code changes; restart manually after editing `.env`.

### 3. Frontend

```bash
cd frontend
npm install
```

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_BACKEND_URL=http://localhost:5002
```

Start the dev server (runs on `http://localhost:5173`):

```bash
npm run dev
```

---

## GitHub OAuth Scopes

RepoReady uses least-privilege scopes by default: **`user:email`** and **`public_repo`**.

Private repository access is strictly opt-in via the **Enable private repos** button in the repository list, which re-authorizes with the **`repo`** scope. Because classic GitHub OAuth does not provide a read-only private repository scope, only enable it if you are comfortable granting that permission.

---

## Scripts

| Directory | Command | Description |
| --- | --- | --- |
| `backend/` | `npm run dev` | Start API in watch mode |
| `backend/` | `npm start` | Start API in production mode |
| `backend/` | `npm run test:security` | Run security & session regression checks |
| `backend/` | `npm run migrate:encrypt-tokens` | Encrypt existing stored GitHub tokens |
| `frontend/` | `npm run dev` | Start Vite dev server |
| `frontend/` | `npm run build` | Build production bundle |
| `frontend/` | `npm run lint` | Lint frontend with `oxlint` |

---

## Security

See [SECURITY.md](./SECURITY.md) for the full security model. Key highlights:

- **No tokens in the browser:** GitHub access tokens remain server-side, encrypted at rest with **AES-256-GCM**.
- **Hardened sessions:** MongoDB-backed sessions (`connect-mongo`) with `httpOnly`, `secure` in production, configurable `sameSite` (`none` in production for cross-domain Vercel + Render, `lax` locally), and session ID regeneration on login.
- **Fail-closed store:** When MongoDB is unreachable, session lookups fail closed (`401`) instead of falling back to in-memory sessions.
- **Strict isolation & validation:** Every resource query is scoped to the authenticated user; inputs and AI outputs are validated with Zod; MongoDB operators and prototype-pollution keys are stripped.
- **CSRF, CORS & rate limiting:** Exact-origin CORS allowlist with credentials, `Origin`/`Referer` verification on state-changing requests, tiered rate limits, and daily per-user AI caps (`AI_DAILY_CAP`, default `100`).
- **Sensitive file filtering:** `.env` files (excluding templates), private keys, cloud credential directories, lock files, and oversized files are excluded before analysis.

---

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the complete Vercel + Render + MongoDB Atlas + GitHub OAuth App checklist.

- **Frontend (Vercel):** Root directory `frontend`, `VITE_BACKEND_URL=https://repoready-3.onrender.com` (or unset to use the `/api` rewrite in `frontend/vercel.json`).
- **Backend (Render):** Root directory `backend`, `NODE_ENV=production`, `FRONTEND_URL`, `CORS_ORIGIN`, `GITHUB_CALLBACK_URL`, `MONGODB_URI`, `SESSION_SECRET`, `TOKEN_ENC_KEY`, `COOKIE_SAMESITE=none`, `TRUST_PROXY=1`.

---

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — system design, directory map, and data flow
- [DEPLOYMENT.md](./DEPLOYMENT.md) — production deployment guide & checklist
- [DESIGN.md](./DESIGN.md) — design system and UI conventions
- [SECURITY.md](./SECURITY.md) — security model, hardening notes, and regression checks
