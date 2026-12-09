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

- Passport GitHub OAuth with `state: true` for CSRF protection of the OAuth flow.
- Server-side sessions with `httpOnly` cookies.
- Configurable `sameSite` (`lax` by default) and `secure` cookies in production.
- Logout destroys the server session and clears the cookie.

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
| `MONGODB_URI` | Set |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Set |
| `GITHUB_CALLBACK_URL` | Exact callback URL registered with GitHub |
| `CORS_ORIGIN` | Exact frontend origin, no wildcard |
| `TOKEN_ENC_KEY` | 32 bytes as 64 hex chars or base64 |

Optional: `COOKIE_SAMESITE` (`lax` by default), `COOKIE_DOMAIN`, `TRUST_PROXY`
(defaults to `1` in production), `FRONTEND_URL`, `PORT`.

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
