# Production deployment

RepoReady runs as a Vercel frontend with the API on a separate Node host.
The browser only ever talks to the Vercel origin:

```
Browser -> https://<vercel-app>            (frontend/vercel.json)
             ├─ /api/:path*  -> proxy to  https://<backend-host>/api/:path*
             └─ everything else           -> /index.html (SPA fallback)
```

Because the `/api` rewrite is same-origin, the session cookie is host-only on
the Vercel domain and no cross-site cookie settings are needed.

Before deploying, check `frontend/vercel.json`:

```json
"destination": "https://repoready-3.onrender.com/api/:path*"
```

Use the backend's real origin (no trailing slash) and keep the `/api/:path*`
suffix. The `/api` rule must stay above the SPA fallback rule.

## Vercel project settings

- Root Directory: `frontend`
- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Environment variables: set `VITE_BACKEND_URL=https://repoready-3.onrender.com`
  for direct cross-origin API calls (or leave it unset to use the same-origin
  `/api` rewrite in `frontend/vercel.json`).
- Do not add `rewrites` in the Vercel dashboard that shadow `vercel.json`.

## Backend environment variables

Set these on the backend host (for example Render). Values below are names and
examples only; never commit real secrets.

| Variable | Production value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `5002` (or platform-provided port) |
| `FRONTEND_URL` | `https://repoready-beryl.vercel.app` |
| `CORS_ORIGIN` | `https://repoready-beryl.vercel.app` (or comma-separated origins) |
| `GITHUB_CLIENT_ID` | Production GitHub OAuth App client id |
| `GITHUB_CLIENT_SECRET` | Production GitHub OAuth App client secret |
| `GITHUB_CALLBACK_URL` | `https://repoready-3.onrender.com/api/auth/github/callback` |
| `MONGODB_URI` | Atlas connection string for the `readydb` database |
| `SESSION_SECRET` | At least 32 random characters |
| `TOKEN_ENC_KEY` | 32 bytes as 64 hex chars or base64 |
| `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENAI_API_KEY` | At least one provider key |
| `AI_DAILY_CAP` | Per-user daily AI request cap (default `100`) |
| `COOKIE_SAMESITE` | `none` (default in production for cross-domain Vercel + Render) |
| `COOKIE_DOMAIN` | Unset (host-only cookie) |
| `SESSION_TTL` | Optional, seconds (default `604800`) |
| `TRUST_PROXY` | `1` (direct Render proxy; use `2` only if proxied via Vercel rewrite) |

`FRONTEND_URL`, `CORS_ORIGIN`, and `GITHUB_CALLBACK_URL` must all use `https`
in production; startup fails fast otherwise.

### `TRUST_PROXY`

Production traffic crosses two proxies before reaching Express: the Vercel
rewrite (1) and the backend platform's own reverse proxy (2). Set
`TRUST_PROXY=2`.

- `true` is rejected at startup. Trusting every hop lets a client spoof
  `X-Forwarded-For` and bypass IP rate limits.
- Too low (for example `0` or `1` behind two hops) makes anonymous requests
  share a proxy IP in the rate limiter, so one client can exhaust the limit for
  everyone.
- Too high lets clients inject forwarded headers.

After deploy, verify the setting with a temporary protected diagnostic route
(for example, authenticated-only, returning `req.ip`, `req.protocol`, and
`req.secure` for a known client), confirm the IP is the real client IP and the
protocol is `https`, then remove the route.

## GitHub OAuth App

Use a separate OAuth App for production so local development redirects keep
working.

- Production app
  - Homepage URL: `https://repoready-beryl.vercel.app`
  - Authorization callback URL: `https://repoready-beryl.vercel.app/api/auth/github/callback`
- Development app (keep existing)
  - Homepage URL: `http://localhost:5173`
  - Authorization callback URL: `http://localhost:5002/api/auth/github/callback`
- Scopes stay least-privilege: `user:email` and `public_repo` by default;
  private repository access is a separate explicit consent with `repo`.

GitHub redirects the browser to the Vercel callback URL, which the `/api`
rewrite forwards to the backend. The cookie set on that response lives on the
Vercel origin.

## MongoDB Atlas

- Network Access: allow `0.0.0.0/0` only because the backend platform's egress
  IPs are not fixed. Treat the connection string as a secret.
- Use a dedicated database user with `readWrite` on the application database
  only (no Atlas admin or cluster-wide roles) and a long random password.
- Keep `tls=true` (or `mongodb+srv://`) in the connection string.
- Sessions are stored in MongoDB (`connect-mongo`); the app fails closed if the
  store is unreachable.
- Rotate the database password and connection string periodically.

## Login error codes

OAuth failures redirect to `/login?error=<code>` with a fixed code; raw
provider/database details stay in server logs.

| Code | Meaning |
| --- | --- |
| `state` | OAuth state did not match (stale, replayed, or tampered callback) |
| `denied` | User declined GitHub authorization |
| `github` | GitHub token exchange or profile fetch failed |
| `session` | Session/state missing before the callback completed |
| `server` | Backend error (token encryption, user save, login session) |

## Post-deploy checks

1. `GET https://repoready-beryl.vercel.app/login` returns the app HTML (200),
   not a Vercel 404.
2. `GET https://repoready-beryl.vercel.app/dashboard` and an unknown path such
   as `/no-such-page` also return the app HTML (client-side routing handles the
   latter).
3. `GET https://repoready-beryl.vercel.app/api/auth/me` while signed out
   returns `401` JSON, not HTML or `200`.
4. Sign in with GitHub and confirm you land on `/dashboard`.
5. In browser DevTools, confirm the `repoready.sid` cookie is `HttpOnly`,
   `Secure`, `SameSite=Lax`, and host-only on the Vercel domain.
6. Reload `/repositories` directly; the page renders (SPA fallback works).
7. Sign out; `/api/auth/me` and `/api/repositories` return `401` again.
8. Start sign-in, decline the GitHub prompt; `/login?error=denied` shows the
   friendly message and "Try again" works.
9. Reuse an old callback URL or tamper its `state`; `/login?error=state` shows
   the friendly message.
10. Request a large/private repository analysis and confirm it completes
    through the proxy within the platform timeout.
11. Run `cd backend && npm run test:security` before and after deploying.
12. Never paste tokens, cookies, secrets, or connection strings into tickets
    or logs.
