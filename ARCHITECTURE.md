# RepoReady Architecture

## Overview

RepoReady is split into four clear layers: **frontend**, **backend (REST API)**, **database**, and **external services** (GitHub, AI providers). Business logic lives in backend services; controllers stay thin; the frontend talks only to the REST API.

The frontend is React 19 + Vite with **JavaScript (JSX)** — there is no TypeScript. Styling is Tailwind CSS v4 configured CSS-first in `src/index.css`.

## High-Level Architecture

```
Frontend (React 19 + Vite + JavaScript/JSX + Tailwind v4)
    ↓  REST API (JSON)
Express 4 Backend (JavaScript, ES modules)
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
│   ├── ui/          # Design-system primitives + index.js barrel:
│   │                #  Button, Card, Badge, Input, Textarea, Progress,
│   │                #  Spinner, Skeleton, EmptyState, ErrorState, Modal,
│   │                #  Separator, Avatar, Dropdown, Tooltip, Tabs, Accordion
│   ├── landing/     # Hero, Problem, HowItWorks, Features, Preview,
│   │                #  ProjectAnalysisPreview, InterviewPreview, Reveal, Footer
│   ├── reactbits/   # Aurora, BlurText, CountUp, FadeContent,
│   │                #  SpotlightCard, StarBorder
│   ├── navbar/      # PublicNavbar; SiteHeader (present but currently unused)
│   ├── repository/  # RepositoryCard
│   ├── icons/       # GithubIcon (custom SVG)
│   └── ProtectedRoute.jsx
├── hooks/
│   ├── useAuth.jsx  # AuthProvider + useAuth hook
│   ├── useIsMobile.js
│   ├── useMediaQuery.js
│   └── usePrefersReducedMotion.js
├── layouts/         # MarketingLayout (public) / AppLayout (authenticated)
├── pages/
│   ├── landing/     # LandingPage
│   ├── login/       # LoginPage
│   ├── dashboard/   # Dashboard (real API data)
│   ├── repositories/# RepositoryListPage (search/sort/filter)
│   ├── analyses/    # AnalysesPage (aggregate status view)
│   ├── analysis/    # RepositoryAnalysisPage
│   ├── xray/        # ProjectXRayPage (full analysis view)
│   ├── interview/   # InterviewPage (Project Defense)
│   ├── preparation/ # PreparationPage (study plan)
│   └── errors/      # NotFoundPage
├── routes/          # createBrowserRouter with code-split routes + ProtectedRoute
├── services/        # API client (axios with credentials)
├── lib/             # QueryClient
├── mocks/           # development.js — development-only, currently unreferenced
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
│       ├── types.js             # AIError + retry classification
│       ├── aiService.js         # AI orchestrator with provider failover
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

## Design System and React Bits

The design system is documented in detail in [DESIGN.md](./DESIGN.md).

- **Tokens:** Tailwind v4 is configured CSS-first. The `@theme` block in `src/index.css` defines brand colors (`brand-*`), semantic status colors, surface/border/text colors, font stacks, radii, and shadows.
- **Primitives:** `components/ui/` holds the reusable UI kit (`Button`, `Card`, `Badge`, `Input`, `Textarea`, `Progress`, `Spinner`, `Skeleton`, `EmptyState`, `ErrorState`, `Modal`, `Separator`, `Avatar`, `Dropdown`, `Tooltip`, `Tabs`, `Accordion`) and a single `index.js` barrel.
- **Navbar:** `PublicNavbar` is one fixed, full-width header with two states. At the top it is a transparent 48px row; after ~24px of scroll a `nav-glass` layer fades in behind it (translucent `surface`, backdrop blur, 1px `border`, `shadow-elevated`) while the row translates down 20px. It reuses the hero's `container-wide` container and holds the brand/slash/links on the left plus a 36px theme toggle, a borderless GitHub repo button with the live star count, and the "Connect GitHub" CTA on the right. The glass stays inset from the viewport edges, the CTA fill tracks the live accent, and the star count is fetched from GitHub's public API and cached for 10 minutes — no fake numbers or accent picker. Under 768px it collapses to brand + hamburger with a focus-trapped mobile sheet (Escape, scroll lock) that carries the links, theme toggle, GitHub repo button, and both buttons.
- **React Bits:** decorative/animated components live in `components/reactbits/`:
  - `Aurora.jsx` — Hero WebGL2 background (lazy-loaded).
  - `BlurText.jsx` — Hero headline.
  - `StarBorder.jsx` — Hero primary CTA.
  - `SpotlightCard.jsx` — Landing feature cards.
  - `FadeContent.jsx` — Login and 404 entrances.
  - `CountUp.jsx` — numeric metrics on data pages.
- **Heavy WebGL rule:** Aurora appears only on public pages. It is disabled on mobile and under `prefers-reduced-motion`, and the static radial-gradient hero is used as the fallback. Authenticated pages use subtle motion only (CountUp, fades, entrances); Interview and X-Ray keep motion minimal.
- **Layering:** decorative backgrounds use `absolute inset-0 -z-10` and `pointer-events-none` so they never block interaction.

## Database Models

### User
`githubId (unique), username (unique), email (unique), avatar, accessToken, refreshToken?, timestamps`

### Repository
`userId (ref:User), githubRepoId (unique), name, fullName, description, language, stars, visibility, updatedAt (GitHub), createdAt (GitHub), cachedAt`

### ProjectAnalysis
`repositoryId (ref:Repository), technologies[], dependencies[], architecture, dataFlows[], knowledgeMap (Mixed), risks[], knowledgeGaps[], attackPoints[], readinessScore, aiReport (Mixed|null), analysisStatus (pending|processing|completed|failed), timestamps`

## GitHub Integration

- OAuth via Passport (`passport-github2`), scopes `user:email` + `repo`.
- Access tokens stored on the User and **never** sent to the frontend.
- `GitHubService` exposes: `getRepositories`, `getRepositoryContents`, `getFileContent`, `getFilteredTree`.
- Repository tree traversal filters: node_modules, .git, dist, build, coverage, .env, secrets, binaries, lock files, media files.

## AI Architecture

```
AIService                    ← business-facing API
  generateAnalysis()         (used by repository analysis when a provider is available)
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
- Providers are instantiated at startup from available API keys and tried in priority order: **Gemini → Groq → OpenAI**.
- Retryable failures (auth, rate limit, timeout, 5xx, network) trigger failover to the next provider; non-retryable failures stop the chain.
- Graceful fallback to the question bank, heuristic evaluation, and local analysis when AI is unavailable or all providers fail.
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
11. **Mock Interview** — Complete in-page session flow with a final report; sessions are client-side and not persisted to the database.
12. **Frontend design pass** — Full visual redesign on the JavaScript/JSX + Tailwind v4 stack.

## Documentation

- [README.md](./README.md) — setup, scripts, and project overview
- [ARCHITECTURE.md](./ARCHITECTURE.md) — this document
- [DESIGN.md](./DESIGN.md) — design system and React Bits usage
- [frontend/AGENTS.md](./frontend/AGENTS.md) — frontend working conventions
- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — phase-by-phase progress
