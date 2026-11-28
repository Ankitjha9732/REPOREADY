# RepoReady — Project Status

_Last updated: Phase 11 — Complete MVP_

## Completed

### Phase 1 — Foundation
- Monorepo layout: `frontend/` + `backend/` with separate `package.json` builds.
- Environment configuration: root `.env.example`, `backend/.env.example`, `frontend/.env.example`.
- Frontend: React 19 + Vite 8 + JavaScript (JSX) + Tailwind CSS v4, design system (10 components), code-split routes, TanStack Query, Framer Motion animations.
- Backend: Express 5 + JavaScript, MongoDB/Mongoose, Passport GitHub OAuth, session support, Zod validation, centralized error handling.
- Documentation: README.md, ARCHITECTURE.md, PROJECT_STATUS.md.

### Phase 2 — GitHub Authentication
- Secure OAuth flow with Passport.js (scopes: `user:email`, `repo`).
- Backend-managed sessions via `express-session` with httpOnly cookies.
- `GET /api/auth/me` returns authenticated user (no secrets exposed to frontend).
- `POST /api/auth/logout` destroys session.
- Frontend `AuthProvider` + `useAuth` hook for auth state management.
- `ProtectedRoute` component wraps authenticated routes.
- User profile display and logout in `AppLayout` header.

### Phase 3 — Repository Listing & Selection
- `GET /api/repositories` with 1-hour MongoDB caching.
- Frontend: search, sort (by name/stars/updated), visibility filter (all/public/private).
- Repository cards: name, description, language, stars, last updated, visibility badge.
- Empty state, error state with retry, loading skeleton.
- TanStack Query for data fetching.

### Phase 4 — Repository Analysis Engine
- `POST /api/repositories/:id/analyze` triggers deep analysis.
- `GET /api/repositories/:id/analysis` returns cached analysis.
- Recursive tree traversal with file filtering (ignores node_modules, .git, dist, binaries, secrets).
- Technology detection from file extensions and `package.json` content (40+ patterns).
- Dependency extraction from `package.json`, `requirements.txt`, `go.mod`.
- Architecture inference: layers, patterns, type classification.
- Data flow detection: API, database, auth, state management.
- Knowledge map generation: frontend, backend, database, auth, testing, deployment.
- Risk identification: env files, no tests, high dependency count.
- Knowledge gap suggestions based on detected technologies.
- Important file detection (config files, entry points).

### Phase 5 — Project X-Ray
- Full-page Project X-Ray view at `/repository/:id/xray`.
- Architecture overview with type, layers, and patterns.
- Technologies detected with evidence.
- Dependencies list (grouped by production/development).
- Data flows visualization.
- Knowledge map grid with sections, related files, and technologies.
- Important files list with reasons.
- Potential risks section.
- Quick actions: Prepare, Defend, back to Repositories.

### Phase 6 — AI Service
- Provider-independent AI architecture: Controller → AI Service → Provider Adapter → AI Provider.
- Provider adapters: OpenAI (gpt-4o-mini), Gemini (gemini-2.0-flash), Groq (llama-3.3-70b-versatile).
- API key detection at startup; no provider is hard-coupled.
- Graceful fallback to question bank when AI is unavailable.
- AI used for: question generation, answer evaluation, preparation plans.

### Phase 7 — Knowledge Map
- Knowledge map displayed in Project X-Ray page.
- Sections: Frontend, Backend, Database, Authentication, Testing, Deployment.
- Each section shows: description, related files, technologies.

### Phase 8 — Interview Question Engine
- Question bank: 10 categories × 5+ questions each.
- Categories: project-overview, architecture, frontend, backend, database, authentication, security, testing, deployment, scalability.
- Difficulty levels: 1-5.
- AI-enhanced question generation when API key is available.
- `POST /api/interview/:id/questions` generates project-specific questions.
- `POST /api/interview/:id/evaluate` evaluates answers (AI or heuristic fallback).

### Phase 9 — Preparation Dashboard
- Preparation plan generator at `/repository/:id/prepare`.
- User specifies available hours (1-16h).
- Plan tiers: Must Know, Should Know, Advanced.
- Prioritized based on detected technologies and knowledge gaps.
- AI-enhanced plan generation when API key is available.
- Summary cards with counts per tier.

### Phase 10 — Project Defense Mode
- Interactive Q&A at `/repository/:id/defend`.
- Question display with category badge and difficulty level.
- Answer input with submit.
- Evaluation display: score, feedback, suggested answer, follow-up question.
- Progress tracking: current question, average score.
- Results summary: score, question review, retry option.

### Phase 11 — Mock Interview
- Complete interview session flow within Project Defense.
- Adaptive scoring based on answer quality.
- Final report with score breakdown per question.
- Review mode showing all questions, answers, and evaluations.

## In Progress

- None.

## Known Issues

- **AI features require API key** — Without `GEMINI_API_KEY`, `OPENAI_API_KEY`, or `GROQ_API_KEY`, AI-enhanced features fall back to heuristic evaluation and static question bank.
- **MongoDB required for all authenticated features** — OAuth, repository listing, analysis, interview all require MongoDB connection.
- **No persistent interview history** — Interview sessions are not saved to the database (in-memory only during session).
- **Bundle size** — Main JS chunk is ~405 KB (framer-motion, react-query, router). Routes are code-split; landing page is ~42 KB.
- **No rate limiting** on API endpoints.
- **No tests** — No test files exist for frontend or backend.

## Architecture Decisions

- **Tailwind v4 CSS-first** configuration via `@tailwindcss/vite`.
- **Code-split routes** with React Router `lazy` + Suspense.
- **Design system primitives** (Button, Card, Badge, Input, Modal, Progress, Spinner, Skeleton, EmptyState, ErrorState).
- **Thin controllers + service layer** on backend.
- **Provider-independent AI abstraction** — no provider is hard-coupled.
- **Repository-grounded analysis** — analysis uses actual file tree content, not README claims.
- **Graceful degradation** — application works without AI keys, MongoDB, or without GitHub OAuth (limited functionality).

## API Routes

### Auth
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/auth/github/login` | Start GitHub OAuth |
| GET | `/api/auth/github/callback` | OAuth callback |
| GET | `/api/auth/me` | Get current user (auth required) |
| POST | `/api/auth/logout` | Destroy session |

### Repositories
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/repositories` | List user's repositories |
| GET | `/api/repositories/:id/analysis` | Get latest analysis |
| POST | `/api/repositories/:id/analyze` | Run deep analysis |

### Interview
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/interview/:id/questions` | Generate interview questions |
| POST | `/api/interview/:id/evaluate` | Evaluate an answer |

### Preparation
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/preparation/:id/plan` | Get preparation plan |
| POST | `/api/preparation/:id/plan` | Generate preparation plan |

### Health
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check |

## Database Models

### User
`githubId, username, email, avatar, accessToken, refreshToken?, timestamps`

### Repository
`userId (ref), githubRepoId, name, fullName, description, language, stars, visibility, updatedAt, createdAt, cachedAt`

### ProjectAnalysis
`repositoryId (ref), technologies[], dependencies[], architecture, dataFlows[], knowledgeMap (Mixed), risks[], knowledgeGaps[], analysisStatus, timestamps`
