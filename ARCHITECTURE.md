# RepoReady Architecture

## Overview

RepoReady is split into four clear layers: **frontend**, **backend (REST API)**, **database**, and **external services** (GitHub, AI providers). Business logic lives in backend services; controllers stay thin; the frontend talks only to the REST API.

## High-Level Architecture

```
Frontend (React + Vite + Tailwind v4)
    ↓  REST API (JSON)
Express Backend
    ├── Authentication         (Passport + GitHub OAuth + sessions)
    ├── GitHub Service         (repos, trees, contents, file filtering)
    ├── Analysis Service       (tech detection, architecture, data flows)
    ├── AI Service             (provider-independent: Gemini/Groq/OpenAI)
    ├── Interview Service      (questions, evaluation, preparation plans)
    └── Database               (MongoDB + Mongoose)
```

## Directory Structure

### Frontend (`frontend/src`)

```
├── components/
│   ├── ui/          # Design system primitives (Button, Card, Badge, Input,
│   │                #  Spinner, Skeleton, Progress, EmptyState, ErrorState, Modal)
│   ├── navbar/      # SiteHeader
│   ├── landing/     # Landing page sections
│   ├── repository/  # RepositoryCard
│   ├── icons/       # GithubIcon (custom SVG)
│   └── ProtectedRoute.jsx
├── hooks/
│   └── useAuth.jsx  # AuthProvider + useAuth hook
├── layouts/         # MarketingLayout (public) / AppLayout (authenticated)
├── pages/
│   ├── landing/     # LandingPage
│   ├── login/       # LoginPage
│   ├── dashboard/   # Dashboard (real API data)
│   ├── repositories/# RepositoryListPage (search/sort/filter)
│   ├── analysis/    # RepositoryAnalysisPage
│   ├── xray/        # ProjectXRayPage (full analysis view)
│   ├── interview/   # InterviewPage (Project Defense mode)
│   ├── preparation/ # PreparationPage (study plan)
│   └── errors/      # NotFoundPage
├── routes/          # createBrowserRouter with code-split routes + ProtectedRoute
├── services/        # API client (axios with credentials)
├── lib/             # QueryClient
├── mocks/           # Development-only mock data
└── utils/           # cn() utility
```

### Backend (`backend/src`)

```
├── config/
│   └── passport.js              # GitHub OAuth strategy
├── controllers/
│   ├── authController.js        # Login, callback, me, logout
│   ├── repositoryController.js  # List repos, analyze, get analysis
│   ├── interviewController.js   # Generate questions, evaluate answers
│   └── preparationController.js # Get/generate preparation plans
├── middleware/
│   ├── auth.js                  # requireAuth guard
│   ├── errorHandler.js          # 404 + error handler
│   └── validate.js              # Zod param validation
├── models/
│   ├── User.js                  # GitHub user + access token
│   ├── Repository.js            # Cached repository metadata
│   └── ProjectAnalysis.js       # Analysis results
├── routes/
│   ├── authRoutes.js
│   ├── repositoryRoutes.js
│   ├── interviewRoutes.js
│   └── preparationRoutes.js
├── services/
│   ├── githubService.js         # GitHub API client + tree traversal
│   ├── analysisService.js       # Deep repository analysis
│   └── ai/
│       ├── types.js             # AIProvider interface
│       ├── aiService.js         # AI orchestrator
│       └── providers/
│           ├── openai.js        # OpenAI adapter
│           ├── gemini.js        # Gemini adapter
│           └── groq.js          # Groq adapter
├── utils/
│   ├── AppError.js              # Custom error class
│   └── publicUser.js            # Safe user serializer
└── app.js                       # Express bootstrap
```

## Data Flow

1. Browser renders a page via React Router (routes code-split with `lazy`).
2. `AuthProvider` checks session via `GET /api/auth/me`.
3. Components fetch data with TanStack Query through the axios client (`services/api.js`).
4. Express validates input (Zod), authenticates (Passport session), and dispatches to a controller.
5. Controllers call services (GitHub, Analysis, AI, Interview, Preparation).
6. Services may call GitHub API, AI providers, or MongoDB models.
7. Structured JSON is returned; errors flow through the centralized error handler.

## Design System (Frontend)

Tailwind CSS v4 configured **CSS-first** in `src/index.css`:

- `@import 'tailwindcss'` and an `@theme` block defines brand colors (`brand-*`), font stacks, surface colors, and shadow tokens.
- All UI primitives in `components/ui/` derive from these tokens.
- States covered: loading (Spinner/Skeleton), error (ErrorState), empty (EmptyState), progress (Progress), dialog (Modal).

## Database Models

### User
`githubId (unique), username (unique), email (unique), avatar, accessToken, refreshToken?, timestamps`

### Repository
`userId (ref:User), githubRepoId (unique), name, fullName, description, language, stars, visibility, updatedAt (GitHub), createdAt (GitHub), cachedAt`

### ProjectAnalysis
`repositoryId (ref:Repository), technologies[], dependencies[], architecture, dataFlows[], knowledgeMap (Mixed), risks[], knowledgeGaps[], analysisStatus (pending|processing|completed|failed), timestamps`

## GitHub Integration

- OAuth via Passport (`passport-github2`), scopes `user:email` + `repo`.
- Access tokens stored on the User and **never** sent to the frontend.
- `GitHubService` exposes: `getRepositories`, `getRepositoryContents`, `getFileContent`, `getFilteredTree`.
- Repository tree traversal filters: node_modules, .git, dist, build, coverage, .env, secrets, binaries, lock files, media files.

## AI Architecture

```
AIService                    ← business-facing API
  generateInterviewQuestions()
  evaluateAnswer()
  generatePreparationPlan()

AIProvider                   ← provider interface
  ├── GeminiProvider         (gemini-2.0-flash)
  ├── GroqProvider           (llama-3.3-70b-versatile)
  └── OpenAIProvider         (gpt-4o-mini)
```

Rules:
- Business logic never couples to one provider.
- Provider selected at startup based on available API keys.
- Graceful fallback to question bank/heuristic evaluation when AI unavailable.
- Repository contents are filtered before any AI processing.
- No `.env` or secrets sent to AI providers.

## Security

- Secrets in environment variables only; `.env` is git-ignored.
- Inputs validated with Zod at the route boundary.
- Centralized 404 + error handler keeps stack traces out of responses.
- Repository endpoints scope queries by `userId` (access control).
- Access tokens stored server-side, never sent to frontend.
- Session cookies: httpOnly, sameSite lax, secure in production.
- Repository file filtering excludes sensitive files before analysis.

## Development Phases (Complete)

1. **Foundation** — Frontend/backend scaffolding, design system, routing, DB, env config.
2. **GitHub** — Secure OAuth, profile + repository listing, session management.
3. **Repository Listing** — Search, sort, filter, caching.
4. **Repository Analysis** — Deep tree traversal, tech detection, architecture extraction, data flows, knowledge map, risks.
5. **Project X-Ray** — Full analysis visualization page.
6. **AI Service** — Provider-independent architecture with Gemini/Groq/OpenAI adapters.
7. **Knowledge Map** — Knowledge map display in X-Ray page.
8. **Interview Questions** — Question bank + AI generation, answer evaluation.
9. **Preparation Dashboard** — Prioritized study plan generation.
10. **Project Defense** — Interactive Q&A with adaptive evaluation.
11. **Mock Interview** — Complete session flow with final report.
