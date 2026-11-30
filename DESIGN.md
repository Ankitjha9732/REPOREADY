# RepoReady Design System

Frontend stack: **React 19 + Vite 8 + JavaScript (JSX) + Tailwind CSS v4**.
There is no TypeScript in the frontend. React Bits components are used in
the **JS + Tailwind** variant and live in `frontend/src/components/reactbits/`.

## Principles

- Dark, serious developer-tool look: consistent spacing, a restrained type
  scale, and high text/background contrast.
- Accent: `brand-*` stays indigo; the landing hero cycles a live accent
  through the aurora palette. There is no accent picker or swatch UI.
  `accent-*` (green) is reserved for success, `warning-*` for caution, and
  `danger-*` for errors.
- Motion is purposeful. One effect per job; if everything moves, nothing
  stands out.
- Data honesty: never invent metrics, thresholds, testimonials, or coaching
  copy. Use real API data or clearly marked placeholders.

## Tokens (`frontend/src/index.css`)

Tailwind v4 is configured CSS-first. The `@theme` block defines:

- **Surfaces:** `bg` `#09090b`, `bg-elevated` `#121214`, `bg-card` `#17171b`,
  `bg-hover` `#1f1f24`, `bg-active` `#27272e`, `overlay`.
- **Borders:** `border` `#27272a`, `border-strong` `#3f3f46`,
  `border-focus` = `brand-500`.
- **Text:** `text` `#f4f4f5`, `text-muted` `#a1a1aa`, `text-subtle` `#71717a`.
- **Brand (indigo):** `brand-300` `#a5b4fc`, `brand-400` `#818cf8`,
  `brand-500` `#6366f1`, `brand-600` `#4f46e5`, `brand-900` `#312e81`.
- **Status:** `accent-*` (green, success), `warning-*` (amber), `danger-*` (red).
- **Fonts:** Geist (`--font-display`, `--font-sans`), Geist Mono
  (`--font-mono`).
- **Radii/shadows:** `radius-*`, `shadow-card`, `shadow-elevated`,
  `shadow-glow`, `shadow-focus`.
- **Type utilities:** `.heading-1` … `.heading-5`, `.body-lg`, `.body`,
  `.body-sm`, `.caption`. Use these instead of raw `text-2xl font-bold`
  combinations.
- **Motion:** `.animate-fade-in`, `.animate-slide-up`, `.animate-scale-in`,
  `.animate-pulse-soft`, `.bg-shimmer`, all disabled under
  `prefers-reduced-motion`.

## UI primitives (`frontend/src/components/ui/`)

Reuse these instead of one-off markup. They are exported from
`components/ui/index.js`:

`Button`, `Card` (`CardHeader`, `CardTitle`, `CardDescription`, `CardContent`,
`CardFooter`), `Badge`, `Input`, `Textarea`, `Progress`, `Spinner`
(`PageLoader`, `InlineLoader`), `Skeleton` (`SkeletonText`, `SkeletonCard`,
`SkeletonTable`), `EmptyState`, `ErrorState`, `Modal`, `Separator`, `Avatar`
(`AvatarGroup`), `Dropdown`, `Tooltip`, `Tabs`, `Accordion`.

`Tooltip`, `Accordion`, and `Modal` are exported but not currently consumed by
a page; they remain part of the kit. `Separator` is used by `Dropdown`.

## React Bits (`frontend/src/components/reactbits/`)

| File | Used by | Notes |
| --- | --- | --- |
| `Aurora.jsx` | Landing `Hero` | Custom WebGL2 background. Lazy-loaded, public pages only, disabled on mobile and `prefers-reduced-motion`. Static radial-gradient fallback when context creation fails. `ogl` is installed but this implementation does not import it. |
| `BlurText.jsx` | Landing `Hero` | Animated headline; `trigger="load"`. |
| `StarBorder.jsx` | Landing `Hero` | Primary "Connect GitHub" CTA. |
| `SpotlightCard.jsx` | Landing `Features` | Pointer-follow spotlight on feature cards. |
| `FadeContent.jsx` | `LoginPage`, `NotFoundPage` | Entrance fade; reduced-motion safe. |
| `CountUp.jsx` | Dashboard, Analysis, Analyses, X-Ray, Interview, Preparation | Numeric metrics; `trigger="load"` on static summaries. |

Rules:

- Use the React Bits **JS + Tailwind** variant, saved to
  `components/reactbits/`.
- Customize via props and wrapper classes; pass colors from `brand-*` tokens.
- Do not rewrite a component's core logic unless explicitly asked.

## Layout and background rules

- Public pages use `MarketingLayout`; authenticated pages use `AppLayout`.
- Backgrounds are decorative: `absolute inset-0 -z-10`, `pointer-events-none`,
  and never block clicks.
- Maximum one heavy WebGL effect per page. Authenticated pages use subtle
  motion only (CountUp, fades, entrance transitions); Interview and X-Ray are
  data-first and keep motion minimal.
- Aurora is public-only and disabled on mobile and reduced motion; the static
  gradient is the fallback, not an empty hero.
- Keep contrast overlays over animated backgrounds so text stays readable.

## Navbar (`PublicNavbar`)

- One fixed, full-width header on public pages. The inner row reuses the hero's
  `container-wide` container, so the logo's left edge and the primary button's
  right edge stay aligned with the hero content.
- **Top state:** fully transparent, no background and no border. A 48px row sits
  14px from the top: `BrandMark` (icon + wordmark), a muted `/`, then the nav
  links with `gap-6`/`lg:gap-10`. Links are `text-sm font-medium`, muted by
  default and full contrast on hover and for the section in view
  (`aria-current`). There is no sliding pill highlight.
- **Scrolled state:** after ~24px of scroll, a rounded glass layer
  (`.nav-glass`, radius 24px) fades in behind the same content. It is a
  translucent `surface` token with `-webkit-backdrop-filter`/`backdrop-filter`
  blur, a low-contrast `border` token, and `shadow-elevated`; a solid `surface`
  fallback is used when backdrop filters are unsupported. The layer extends
  past the content (`-inset-x-1.5 sm:-inset-x-2.5 lg:-inset-x-4`,
  `-inset-y-2.5`) but stays inset from the viewport edges on mobile, and only
  its opacity changes, so nothing shifts horizontally. The row translates
  down 20px when scrolled (~24px glass top offset) over a 200ms ease-out
  transition, disabled for `prefers-reduced-motion`.
- Right cluster (`gap-3 lg:gap-[18px]`): a 36px square theme toggle (the
  `aria-label` names the action it will perform), a borderless GitHub repo
  button showing the GitHub mark and the live star count, and the primary
  "Connect GitHub" CTA with the 16px GitHub mark. Controls are 36px tall with a
  10px radius and no border. The CTA fill tracks the hero's
  `--live-accent-solid` token so it matches the aurora, with white text at
  ≥4.5:1 across phases. The repo count comes from GitHub's public API and is
  cached for 10 minutes. No fake numbers, accent picker, or swatch.
- `PublicNavbar` is prop-driven: `brandName`, `brandHref`, `links`,
  `githubHref`, `ctaLabel`, and `ctaHref`.
- Under 768px the header shows the brand and a hamburger. The same transparent
  and glass states apply. The sheet holds the links, theme toggle, GitHub repo
  button with the live star count, and Connect GitHub with a focus trap,
  Escape to close, and body scroll lock.
- All labels and controls use `whitespace-nowrap`; interactive elements have
  visible `:focus-visible` rings (`accent-ring`, at least 3:1 in both themes).


## Accessibility

- Visible `:focus-visible` rings use `brand-500`.
- Decorative visuals are `aria-hidden`; headings stay semantic.
- Honor `prefers-reduced-motion` for CSS and canvas animation.
- Ensure keyboard access for menus, tabs, and dialogs.

## Browser support

Target current Chrome, Edge, Firefox, and Safari.

- Tailwind's `backdrop-blur-*` utilities emit `-webkit-backdrop-filter`.
  Custom `.glass` and `.glass-strong` utilities include the WebKit prefix.
- `mask-image` is set with both `WebkitMaskImage` and `maskImage`.
- `color-mix()` requires Safari 16.2+ and Firefox 113+; it is used for
  translucent surfaces and glows, with solid token colors as the base.
- Scrollbars use `::-webkit-scrollbar` plus `scrollbar-width` for Firefox.

## Do / Don't

- Do reuse `ui/` primitives, theme tokens, and `cn()`.
- Do keep loading, error, and empty states on every data-driven view.
- Don't hardcode colors or add a second icon/animation library.
- Don't add an accent picker/swatch, or let the fixed navbar overlap page
  content without matching top padding.
- Don't import `src/mocks/` from production code.
- Don't fake data, stats, testimonials, or counts; GitHub stars must come from
  the public API.
