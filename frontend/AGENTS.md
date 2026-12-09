# RepoReady Frontend Guide

Product: AI-powered project understanding and interview prep platform
("Know your code before you defend it"). Tone: serious, focused,
developer-tool. Animation must be purposeful, never decorative noise.

Read `../ARCHITECTURE.md` and `../DESIGN.md` first. The README status is
kept in sync, but the code remains the source of truth. Work in
`frontend/` only. Never touch `backend/`, API contracts, or the OAuth flow.

## Stack
React 19, Vite, **JavaScript (JSX)** — not TypeScript. Tailwind v4
(CSS-first, tokens in `src/index.css` under `@theme`), React Router v7
(code-split routes), TanStack Query, Framer Motion, Lucide React, axios
client in `services/api.js`. Package manager: npm. Design rules live in
`../DESIGN.md`.

## Existing conventions (follow them)
- Reuse `src/components/ui/` primitives (Button, Card, Badge, Input,
  Spinner, Skeleton, Progress, EmptyState, ErrorState, Modal).
- Use theme tokens (`brand-*`, surface colors, shadows) and `cn()`.
  Never hardcode colors.
- Icons: Lucide only (custom GithubIcon already exists).
- Use the `Logo` component from `src/components/brand/Logo.jsx` for every brand mark; never inline or copy logo SVGs elsewhere.
- Animation: Framer Motion is already installed. Do not add a second
  animation library when avoidable. Install gsap, three, ogl, etc. only
  when a chosen React Bits component truly requires them.
- Landing sections go in `components/landing/`, pages in `pages/<name>/`.
- Keep `PublicNavbar` as one fixed, full-width header with two states: a
  transparent row at the top and a rounded glass bar after ~24px of scroll.
  Reuse `Logo`, the hero's `container-wide` container, and theme tokens.
  It is prop-driven (`brandName`, `brandHref`, `links`, `githubHref`,
  `ctaLabel`, `ctaHref`); the GitHub repo button shows a live, cached star count
  from the public API. No fake counts, accent picker, or swatch.
- The landing showcase lives in `components/landing/ProductShowcase.jsx` and
  owns the `#example` anchor (Preview is `#what-you-get`). Keep it CSS-only (no
  second WebGL canvas), use the `x-ray.json` / Analysis / Interview topics cards,
  and preserve the 1024–1920px scaling plus the under-768px stacked layout.
  `FadeContent` drives the card entrances; respect `prefers-reduced-motion`.
- Every data-driven view keeps loading, error and empty states.
- Never import from `src/mocks/` in services or production code.

## React Bits (https://reactbits.dev)
Preferred source for animated and decorative UI.

### How to use it
1. Use the `reactbits` MCP tools (`list_components`, `get_component`).
   Confirm a component exists before planning around it.
2. Never write a React Bits component from memory. Always fetch the real
   source and props first.
3. If the MCP is unavailable, fall back to the CLI command shown on the
   component's page at reactbits.dev, or the source in
   https://github.com/DavidHDev/react-bits. Say so before doing it.
4. Use the JS + Tailwind variant. Save to `src/components/reactbits/`.
5. Customize via props and wrapper classes. Pass colors from `brand-*`
   tokens. Don't edit the component's core logic unless asked.

### Where to use it
- Landing and Login: backgrounds, text effects, spotlight cards,
  scroll reveals.
- Authenticated pages (Dashboard, Repositories, Analysis, X-Ray,
  Interview, Preparation): subtle only, such as CountUp, fade or
  entrance animations, and animated lists. No full-screen WebGL.
- Interview and X-Ray are data-first and focus-sensitive. Keep motion
  minimal there.

### Performance and accessibility
- Max one heavy WebGL effect per page. Disable or simplify it on mobile.
- Lazy-load heavy effects (routes are already code-split).
- Respect `prefers-reduced-motion`.
- Keep text readable over animated backgrounds (contrast, overlay).
- Backgrounds sit behind content (`absolute inset-0 -z-10`) and must not
  block clicks.

## Design direction
- Dark, serious developer-tool look with consistent spacing and type scale.
- One accent color from `brand-*`. Max two font stacks from the theme.
- One effect per job. If everything moves, nothing stands out.

## Workflow
1. Read `../DESIGN.md`, then state which React Bits components you'll use
   and why, before coding.
2. Fetch source, install only missing deps, build one section at a time.
3. Make it responsive (mobile first) and accessible (focus states, alt text).
4. Run `npm run build && npm run lint`, fix errors, then summarize files
   changed and packages installed.
5. Don't delete or rewrite files unrelated to the task.

## Don't
- Don't add large UI kits (MUI, Chakra, etc.) without asking.
- Don't add new icon or animation libraries without asking.
- Don't invent component names or props. Verify with the MCP.
- Don't fake data, stats, or testimonials. Use real API data or clearly
  marked placeholders.