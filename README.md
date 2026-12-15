# RepoReady

Know your code before you defend it.

RepoReady analyzes a GitHub repository and turns it into interview-ready
material: a project understanding report, an interactive X-Ray, project-defense
questions, and a prioritized preparation plan — all grounded in the actual
repository contents.

## Stack

- **Frontend:** React 19, Vite, JavaScript (JSX), Tailwind CSS v4, TanStack
  Query, Framer Motion — in `frontend/`.
- **Backend:** Node.js, Express 4 (JavaScript, ES modules), Passport GitHub
  OAuth with server-side sessions, Zod validation — in `backend/`.
- **Database:** MongoDB via Mongoose.
- **AI providers:** Gemini, Groq, and OpenAI behind a provider-independent
  service with failover.

## Prerequisites

- Node.js 20+
- npm
- MongoDB (local or hosted)
- A GitHub OAuth App
- At least one AI provider API key

## Setup

### 1. Backend

```bash
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env` and fill in the values:

- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` from your GitHub OAuth App.
- `GITHUB_CALLBACK_URL` (local: `http://localhost:5002/api/auth/github/callback`).
- `MONGODB_URI`.
- `SESSION_SECRET` — at least 32 random characters in production.
- `SESSION_TTL` — optional session lifetime in seconds (default `604800` =
  7 days); sets both the cookie max-age and the session-store TTL.
- `CORS_ORIGIN` — the exact frontend origin (no wildcard).
- `TOKEN_ENC_KEY` — a 32-byte key used to encrypt GitHub tokens at rest
  (required in production). Generate one with:

  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

- At least one of `GEMINI_API_KEY`, `GROQ_API_KEY`, or `OPENAI_API_KEY`.

If you already have stored GitHub tokens and just enabled `TOKEN_ENC_KEY`, run
the one-time migration:

```bash
npm run migrate:encrypt-tokens
```

Start the API:

```bash
npm run dev
```

`npm run dev` uses Node's built-in `--watch`, so code changes restart the
server automatically. Changes to `.env` are not watched; restart the server
manually after editing `.env`. The API listens on port `5002` by default
(`PORT` in `backend/.env`).

### 2. Frontend

```bash
cd frontend
npm install
```

Copy `frontend/.env.example` to `frontend/.env` and set `VITE_BACKEND_URL`
(local: `http://localhost:5002`), then:

```bash
npm run dev
```

The frontend runs at `http://localhost:5173`.

## GitHub OAuth scopes

RepoReady requests least-privilege scopes by default: `user:email` and
`public_repo`. Access to private repositories is opt-in — use the
**Enable private repos** button in the repository list to re-authorize with the
`repo` scope. Classic GitHub OAuth has no read-only repository scope, so the
private flow grants write access to the selected repositories; only enable it if
you are comfortable with that.

## Scripts

| Location    | Command                        | Description                          |
| ----------- | ------------------------------ | ------------------------------------ |
| `backend/`  | `npm run dev`                  | Start the API (watch mode)           |
| `backend/`  | `npm start`                    | Start the API (production)           |
| `backend/`  | `npm run test:security`        | Run the security regression checks   |
| `backend/`  | `npm run migrate:encrypt-tokens` | Encrypt existing stored tokens     |
| `frontend/` | `npm run dev`                  | Start the Vite dev server            |
| `frontend/` | `npm run build`                | Production build                     |
| `frontend/` | `npm run lint`                 | Lint the frontend                    |

## Security

See [SECURITY.md](./SECURITY.md). Highlights:

- GitHub access tokens are encrypted at rest with AES-256-GCM.
- Every repository and analysis request is scoped to the authenticated user.
- Inputs are validated with Zod; errors never leak stack traces.
- Session cookies are `httpOnly`, configurable `sameSite`, and `secure` in
  production. Sessions live in MongoDB (`connect-mongo`) so they survive
  restarts, and the store fails closed when the database is down.
- Rate limiting protects the API, authentication, and AI-backed endpoints.
- AI usage is capped per user per day (`AI_DAILY_CAP`, default 100).
- Repository data sent to AI providers is treated as untrusted input.

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — system design and data flow
- [DESIGN.md](./DESIGN.md) — design system and UI conventions
- [SECURITY.md](./SECURITY.md) — security model and hardening notes
- [frontend/AGENTS.md](./frontend/AGENTS.md) — frontend working conventions
