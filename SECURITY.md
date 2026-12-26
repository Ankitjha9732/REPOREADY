# Security

This document describes how RepoReady protects user data and the repository
content it analyzes, plus the operational requirements for running it safely.

## Reporting a vulnerability

Please do not open a public issue for security problems. Report them privately to
the maintainers with steps to reproduce. Avoid including real tokens, secrets, or
private repository contents in reports.

## Security model

- **Sessions, not tokens, in the browser.** GitHub access tokens stay on the
  server. The browser only receives an `httpOnly` session cookie.
- **Per-user access control.** Every repository, analysis, interview, and
  preparation endpoint resolves the resource through the authenticated user and
  returns `404` for resources owned by someone else.
- **Least-privilege OAuth.** The default GitHub scopes are `user:email` and
  `public_repo`. Private repository access is an explicit opt-in re-authorization
  with the `repo` scope.

## Implemented controls

### Authentication and sessions

- Passport GitHub OAuth with `state: true` for CSRF protection of the OAuth flow;
  a missing or wrong `state` is rejected before any callback processing.
- Server-side sessions with `httpOnly` cookies, persisted in MongoDB through
  `connect-mongo` on the shared Mongoose connection, so sessions survive server
  restarts and work across instances.
- The session store fails closed: while MongoDB is unreachable, session lookups
  time out and requests are treated as unauthenticated — there is no in-memory
  fallback. Production startup fails fast if the store cannot be reached.
- Session ids are regenerated on login (session-fixation defence) and the old
  session is destroyed in the store.
- Post-login redirects only accept a validated relative `from` path (same-origin,
  single leading `/`, no scheme, `//`, backslashes, or control characters);
  anything else falls back to the dashboard.
- Cookie and store lifetime share `SESSION_TTL` seconds (default 604800 = 7
  days); `sameSite` defaults to `none` in production (for cross-domain Vercel +
  Render) and `lax` in development, and cookies are `secure` in production.
- Logout destroys the stored session and clears the cookie (`repoready.sid`).
- The frontend treats a `401` on protected calls as session expiry: it clears
  auth state and the TanStack Query cache once (single-flight guard) and
  redirects to `/login?from=...&reason=expired`. The initial `/api/auth/me`
  probe and the logout call are exempt, and public pages never redirect.

### Tokens at rest

- GitHub access and refresh tokens are encrypted with AES-256-GCM using
  `TOKEN_ENC_KEY` before being stored.
- Ciphertext is tagged with an `enc:v1:` prefix so plaintext legacy values can be
  detected and migrated.
- Tokens are decrypted only in memory for outbound GitHub API calls.
- Production startup fails fast if `TOKEN_ENC_KEY` is missing or invalid.

To encrypt tokens created before encryption was enabled:

```bash
cd backend
npm run migrate:encrypt-tokens
```

### Input validation and request hardening

- Environment configuration is validated at startup with Zod; production
  requires `SESSION_SECRET` (32+ chars), `MONGODB_URI`, GitHub OAuth credentials,
  and `TOKEN_ENC_KEY`.
- Route parameters, bodies, and query strings are validated with strict Zod
  schemas.
- JSON request bodies are limited to 100 KB.
- Incoming payloads are sanitized to strip MongoDB operator keys (`$`), dotted
  keys, and prototype-pollution keys (`__proto__`, `constructor`, `prototype`).
- State-changing requests are checked against the configured frontend
  `CORS_ORIGIN` via the `Origin`/`Referer` header.
- CORS uses one exact origin and credentials; wildcards are rejected.
- Centralized error handling maps known errors to safe status codes and never
  returns stack traces.
- Rate limiting is applied globally to the API, more tightly to authentication
  endpoints, and to expensive AI/analysis endpoints that call GitHub or AI
  providers. Authenticated requests are keyed by user id, with IP as the
  fallback for anonymous requests.
- A per-user daily cap on AI-backed requests is stored in MongoDB
  (`AI_DAILY_CAP`, default 100).
- Only one repository analysis may run per user at a time (in-process guard
  with a 10-minute TTL; conflicts return `409` with `ANALYSIS_IN_PROGRESS` and
  the running `repositoryId`; multi-instance deployments should back it with a
  shared store). A `ProjectAnalysis` left in `processing` for more than 15
  minutes is treated as stale and failed.

### Repository data handling

- File traversal skips sensitive names and directories, including `.env` files
  (except `.env.example`-style templates), private keys, cloud credential
  directories (`.aws`, `.ssh`, `.kube`, `.docker`, `.gnupg`), and common binary
  or lock files.
- Repository contents are wrapped in a delimited data block and the model is
  instructed to treat them as untrusted data, reducing prompt-injection risk.
- AI responses are validated against strict schemas before they are saved.
- Repository reads are bounded: at most 20,000 tree entries, 200 files, 500 KB
  per file, and 5 MB of total file content per analysis.

### Response hygiene

- Access tokens are never serialized to the frontend; user responses use a safe
  public serializer.
- AI provider and database failures return generic error messages.

## Required production environment

| Variable | Requirement |
| --- | --- |
| `NODE_ENV` | `production` |
| `SESSION_SECRET` | At least 32 random characters |
| `MONGODB_URI` | Set (also stores sessions) |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Set |
| `GITHUB_CALLBACK_URL` | Exact callback URL registered with GitHub; `https` in production |
| `FRONTEND_URL` | Exact frontend origin used for redirects; `https` in production |
| `CORS_ORIGIN` | Exact frontend origin, no wildcard; `https` in production |
| `TOKEN_ENC_KEY` | 32 bytes as 64 hex chars or base64 |

Optional: `COOKIE_SAMESITE` (`lax` by default), `COOKIE_DOMAIN`,
`TRUST_PROXY` (`false` or a non-negative integer hop count, never `true`;
defaults to `1` in production, use `2` behind the Vercel `/api` rewrite plus
the backend platform proxy), `PORT` (default `5002`), `SESSION_TTL` (session
lifetime in seconds, default `604800`).

OAuth failures redirect to `/login?error=<code>` using a fixed set of codes
(`state`, `denied`, `github`, `session`, `server`); raw provider and database
error details are only logged server-side. See `DEPLOYMENT.md` for the full
production checklist.

## Security regression checks

Run the backend security checks with:

```bash
cd backend
npm run test:security
```

The script uses Node's built-in test runner and `fetch` (no extra packages).
By default it runs in **stubbed-DB mode**: no database connection is made and
database-backed behaviour is exercised with in-process stubs, so it is safe to
run anywhere.

To run the integration variants against a real MongoDB, pass `--real-db`:

```bash
node scripts/security-check.js --real-db
```

Real-DB mode never touches the configured development/production data. It
derives a separate database named `<current-db>_security_test` from
`MONGODB_URI` and refuses to run unless the resulting name contains `test`.
The fixtures it creates are removed afterwards.

The checks cover: 401 on protected routes, cross-user 404s, NoSQL operator and
prototype-pollution payload rejection, 413 request-size limits, 429 rate
limiting, token-free responses, repository file-filter bypass cases, AI output
schema rejection, analysis-lock release (success, error, abort, and the
10-minute timeout TTL), `GET /api/repositories/:id/analysis` returning the
`not_analyzed` response instead of 503, quota/store-unavailable behaviour, and
the AES-256-GCM token round trip. Session/OAuth checks cover persistence across
a simulated restart, logout invalidation, forged and wrong cookies, store
outage returning `401` without an in-memory fallback, session-id regeneration
on login, OAuth `state` rejection, session documents containing no tokens,
and `from`/`returnTo` path validation on both frontend and backend. The script
never prints tokens, cookies, secrets, or connection strings.

## Operational recommendations

- Serve both frontend and API over HTTPS; set `COOKIE_SAMESITE=none` only when a
  cross-site deployment requires it.
- Terminate TLS at a reverse proxy or platform edge, and set `TRUST_PROXY` to
  match the number of proxy hops. Application rate limits use the client IP, so
  correct proxy configuration matters.
- The built-in rate limiter uses in-process memory. When running multiple
  instances, use a shared store or add edge rate limiting so limits are global.
- Rotate `SESSION_SECRET`, `TOKEN_ENC_KEY`, and OAuth/provider credentials
  periodically, and store them in a secrets manager rather than a file.
- Rotate `TOKEN_ENC_KEY` by decrypting with the old key and re-encrypting with
  the new one; do not simply replace the key while encrypted tokens exist.
- Restrict MongoDB network access and use a dedicated database user.
- Review GitHub OAuth App callback URLs and granted scopes regularly.

## Out of scope

RepoReady analyzes third-party repository contents. It does not execute that
code. Repository owners should still avoid committing secrets; filtering lowers
but does not eliminate the risk of sensitive data being included in an analysis.
