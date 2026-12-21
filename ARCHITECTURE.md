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
├── assets/brand/    # Lens mark/wordmark SVG source artwork
├── components/
│   ├── ui/          # Design-system primitives + index.js barrel:
│   │                #  Button, Card, Badge, Input, Textarea, Progress,
│   │                #  Spinner, Skeleton, EmptyState, ErrorState, Modal,
│   │                #  Separator, Avatar, Dropdown, Tooltip, Tabs, Accordion
│   ├── brand/       # Logo (inline SVG, CSS-variable colors)
│   ├── landing/     # Hero, ProductShowcase, Problem, HowItWorks, Features,
│   │                #  Preview, ProjectAnalysisPreview, InterviewPreview, Reveal, Footer
│   ├── reactbits/   # Aurora, BlurText, CountUp, FadeContent,
│   │                #  SpotlightCard, StarBorder
│   ├── navbar/      # PublicNavbar
│   ├── repository/  # RepositoryCard
│   ├── icons/       # GithubIcon (custom SVG)
│   └── ProtectedRoute.jsx
├── hooks/
│   ├── useAuth.jsx  # AuthProvider + useAuth hook
│   ├── useGithubStars.js  # Live GitHub star count (10-minute cache)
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
├── config/          # api.js — single API base URL (VITE_BACKEND_URL)
├── lib/             # QueryClient
├── mocks/           # development.js — development-only, currently unreferenced
└── utils/           # cn() utility
```

### Backend (`backend/src`)

```
├── config/
│   ├── env.js                   # Zod-validated environment config
│   └── passport.js              # GitHub OAuth strategy (token encryption)
├── controllers/
│   ├── authController.js        # Login, callback, me, logout
│   ├── repositoryController.js  # List repos, analyze, get analysis
│   ├── interviewController.js   # Generate questions, evaluate answers
│   └── preparationController.js # Get/generate preparation plans
├── middleware/
│   ├── auth.js                  # requireAuth guard
│   ├── errorHandler.js          # 404 + safe error handler
│   ├── originCheck.js           # Origin/Referer CSRF check
│   ├── sanitize.js              # Strip Mongo/operator/prototype keys
│   └── validate.js              # Zod param/body/query validation
├── models/
│   ├── User.js                  # GitHub user + encrypted access token
│   ├── Repository.js            # Cached repository metadata
│   └── ProjectAnalysis.js       # Analysis results (userId-scoped)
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
│       ├── schemas.js           # Zod validation of AI output
│       ├── aiService.js         # AI orchestrator with provider failover
│       └── providers/
│           ├── openai.js        # OpenAI adapter
│           ├── gemini.js        # Gemini adapter
│           └── groq.js          # Groq adapter
├── utils/
│   ├── AppError.js              # Custom error class
│   ├── analysisLock.js          # Per-user analysis lock (10-minute TTL)
│   ├── ownership.js             # User-scoped resource lookups
│   ├── publicUser.js            # Safe user serializer
│   └── tokenCrypto.js           # AES-256-GCM token encryption
├── validation/
│   └── schemas.js               # Strict request schemas
└── app.js                       # Express bootstrap (health, routing, graceful shutdown)
```

## Data Flow

1. Browser renders a page via React Router (routes code-split with `lazy`).
2. `AuthProvider` checks session via `GET /api/auth/me`.
3. Components fetch data with TanStack Query through the axios client (`services/api.js`).
4. Express sanitizes the payload, checks the request origin, validates input (Zod), authenticates (Passport session), and dispatches to a controller.
5. Controllers call services (GitHub, Analysis, AI, Interview, Preparation).
6. Services may call GitHub API, AI providers, or MongoDB models.
7. Structured JSON is returned; errors flow through the centralized error handler.

## Design System and React Bits

The design system is documented in detail in [DESIGN.md](./DESIGN.md).

- **Tokens:** Tailwind v4 is configured CSS-first. The `@theme` block in `src/index.css` defines brand colors (`brand-*`), semantic status colors, surface/border/text colors, font stacks, radii, and shadows. A `[data-theme='light']` override supplies the warm cream palette for public pages (landing, login, 404) through those same semantic tokens; authenticated pages stay dark. `useTheme` and the no-flash script in `index.html` apply `data-theme`, `color-scheme`, `background-color`, and the `theme-color` meta.
- **Brand:** `components/brand/Logo.jsx` inlines the lens artwork from `assets/brand/` with `var(--logo-main)`, `var(--logo-node)`, and `var(--logo-text)`; those variables follow the nearest `data-theme` ancestor, so authenticated pages stay dark even when `<html>` is light. `public/repoready-favicon.svg` is the background-free favicon.
- **Primitives:** `components/ui/` holds the reusable UI kit (`Button`, `Card`, `Badge`, `Input`, `Textarea`, `Progress`, `Spinner`, `Skeleton`, `EmptyState`, `ErrorState`, `Modal`, `Separator`, `Avatar`, `Dropdown`, `Tooltip`, `Tabs`, `Accordion`) and a single `index.js` barrel.
- **Navbar:** `PublicNavbar` is one fixed, full-width header with two states. At the top it is a transparent 48px row; after ~24px of scroll a `nav-glass` layer fades in behind it (translucent `surface`, backdrop blur, 1px `border`, `shadow-elevated`) while the row translates down 20px. It reuses the hero's `container-wide` container and holds the shared `Logo` wordmark, the `/` separator, and the links on the left plus a 36px theme toggle, a borderless GitHub repo button with the live star count, and the "Connect GitHub" CTA on the right. The glass stays inset from the viewport edges, the CTA fill tracks the live accent, and the star count is fetched from GitHub's public API and cached for 10 minutes — no fake numbers or accent picker. Under 768px the hamburger button is replaced by the shared `MorphMenu` component (see `DESIGN.md` for the full spec), which grows the avatar button in-place into a vertically-paneled menu anchored top-right; the desktop navbar markup at >=768px is unchanged. The `MorphMenu` is also wired into `AppLayout` below the same breakpoint, with dark-pinned styling and the signed-in user's avatar, GitHub profile, and sign-out items.
- **Product showcase:** `ProductShowcase` sits below the hero CTAs as `<figure id="example">` (the "Example" nav link targets the `#what-you-get` Preview section instead). It is a CSS-only 16 / 8.5 panel with tinted gradients, a dot grid, and three overlapping cards: `x-ray.json` code, Analysis check lines, and Interview topics. Cards fade in with `FadeContent`, the checks sequence once on intersection, and motion is disabled under `prefers-reduced-motion`. Desktop sizing uses `container-type: inline-size` + `cqw`/`clamp`; under 768px the cards stack, and the code font drops to 11px to avoid clipping. It adds no WebGL canvas.
- **React Bits:** decorative/animated components live in `components/reactbits/`:
  - `Aurora.jsx` — Hero WebGL2 background (lazy-loaded).
  - `BlurText.jsx` — Hero headline.
  - `StarBorder.jsx` — Hero primary CTA.
  - `SpotlightCard.jsx` — Landing feature cards.
  - `FadeContent.jsx` — Login/404 entrances and the showcase cards.
  - `CountUp.jsx` — numeric metrics on data pages.
- **Heavy WebGL rule:** Aurora appears only on public pages. It is disabled on mobile and under `prefers-reduced-motion`, and the static radial-gradient hero is used as the fallback. The product showcase is CSS-only, so it never adds a second WebGL canvas. Authenticated pages use subtle motion only (CountUp, fades, entrances); Interview and X-Ray keep motion minimal.
- **Layering:** decorative backgrounds use `absolute inset-0 -z-10` and `pointer-events-none` so they never block interaction.

## Database Models

### User
`githubId (unique), username (unique), email (unique), avatar, accessToken, refreshToken?, timestamps`

### Repository
`userId (ref:User), githubRepoId (unique), name, fullName, description, language, stars, visibility, updatedAt (GitHub), createdAt (GitHub), cachedAt`

### ProjectAnalysis
`userId (ref:User), repositoryId (ref:Repository), technologies[], dependencies[], architecture, dataFlows[], knowledgeMap (Mixed), risks[], knowledgeGaps[], attackPoints[], readinessScore, aiReport (Mixed|null), analysisStatus (pending|processing|completed|failed), timestamps`

## GitHub Integration

- OAuth via Passport (`passport-github2`) with OAuth `state` protection. Default scopes are `user:email` + `public_repo`; private repositories are an explicit opt-in re-authorization with the `repo` scope.
- Access tokens are encrypted at rest (AES-256-GCM) and **never** sent to the frontend.
- `GitHubService` exposes: `getRepositories`, `getRepositoryContents`, `getFileContent`, `getFilteredTree`. Requests time out and retry transient/rate-limited failures with backoff.
- Repository tree traversal filters: node_modules, .git, dist, build, coverage, `.env`, secrets, private keys, cloud credential directories, binaries, lock files, media files.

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
- Repository contents are sent inside a delimited data block and treated as untrusted data to reduce prompt-injection risk.
- AI responses are validated against strict Zod schemas before use or storage.
- No `.env` or secrets sent to AI providers.

## Security

- Secrets live in environment variables only; `.env` files are git-ignored. Production config is validated at startup and fails fast when required values are missing.
- Inputs are sanitized against MongoDB operator/prototype-pollution keys and validated with Zod at the route boundary.
- State-changing requests are checked against the configured frontend origin.
- Centralized 404 + error handler keeps stack traces out of responses.
- Repository and analysis endpoints scope queries by `userId` (access control) and return `404` for other users' resources.
- `GET /api/repositories/:id/analysis` returns `200 { status: "not_analyzed", analysis: null }` for an owned repository with no analysis. A `processing` record older than 15 minutes is treated as failed.
- Repository lists include `analysisStatus`, resolved for all repositories in one aggregate query. Dashboard and analysis list views fetch detail lazily with a concurrency limit of 3.
- Analysis starts are guarded by a per-user in-process lock with a 10-minute TTL. Conflicts return `409` with `code: ANALYSIS_IN_PROGRESS` and the running `repositoryId`.
- MongoDB connection failures are logged without connection details and retried every 5 seconds until connected.
- Access tokens are encrypted at rest with AES-256-GCM and never sent to the frontend.
- Session cookies: `httpOnly`, `sameSite` configurable (`lax` by default), `secure` in production. Sessions are stored in MongoDB (`connect-mongo`, sharing the Mongoose connection) with `SESSION_TTL`-aligned cookie and store expiry (default 7 days). The store fails closed when the database is unreachable — requests become 401 instead of falling back to memory — and production fails fast at startup if the store is unavailable. Login regenerates the session id, post-login redirects accept only validated relative `from` paths, and the frontend clears auth state and the query cache once and redirects to `/login?reason=expired` on a `401`.
- CORS allows one exact origin and credentials; wildcards are rejected.
- Application-level rate limiting guards the API, authentication, and expensive AI/analysis endpoints (keyed by user id when signed in, otherwise IP).
- Per-user AI usage is counted in MongoDB with a configurable daily cap (`AI_DAILY_CAP`).
- Repository reads are bounded (20,000 tree entries, 200 files, 500 KB/file, 5 MB total) and GitHub/AI calls have request timeouts.
- Repository file filtering excludes sensitive files before analysis.

See [SECURITY.md](./SECURITY.md) for the full model and operational guidance.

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
- [SECURITY.md](./SECURITY.md) — security model and operational guidance
- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — phase-by-phase progress
