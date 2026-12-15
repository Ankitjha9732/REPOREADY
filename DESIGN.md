# RepoReady Design System

Frontend stack: **React 19 + Vite 8 + JavaScript (JSX) + Tailwind CSS v4**.
There is no TypeScript in the frontend. React Bits components are used in
the **JS + Tailwind** variant and live in `frontend/src/components/reactbits/`.

## Principles

- Serious developer-tool look: consistent spacing, a restrained type scale,
  and high text/background contrast. Authenticated pages are dark; public pages
  (landing, login, 404) use a warm cream theme. Both share one token system —
  see [Themes](#themes).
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
  (`--font-mono`), Instrument Serif Italic (`--font-accent`, hero label only).
- **Radii/shadows:** `radius-*`, `shadow-card`, `shadow-elevated`,
  `shadow-glow`, `shadow-focus`.
- **Type utilities:** `.heading-1` … `.heading-5`, `.body-lg`, `.body`,
  `.body-sm`, `.caption`. Use these instead of raw `text-2xl font-bold`
  combinations.
- **Motion:** `.animate-fade-in`, `.animate-slide-up`, `.animate-scale-in`,
  `.animate-pulse-soft`, `.bg-shimmer`, all disabled under
  `prefers-reduced-motion`.

## Logo

The final artwork is the "Repo lens". Source SVGs live in
`frontend/src/assets/brand/`: `repoready-lens-mark-{dark,light}.svg` (symbol)
and `repoready-lens-wordmark-{dark,light}.svg` (symbol + outlined name).
`frontend/public/repoready-favicon.svg` is the background-free favicon and
switches color with the browser's color scheme. The README uses the wordmark
SVGs in a `<picture>` element.

`components/brand/Logo.jsx` inlines the exact geometry. It accepts
`variant="wordmark" | "mark"`, `height` (px), `className`, and `decorative`
(default `true`); width is `auto` from the fixed height and viewBox. Colors
come from `--logo-main`, `--logo-node`, and `--logo-text`: `#f4f4f5`,
`#34d399`, `#fafafa` in dark and `#1f1b16`, `#059669`, `#1f1b16` in light.
`:root` defaults to the dark values, and `[data-theme]` overrides follow the
nearest ancestor, so the wordmark in `AppLayout` stays dark when `<html>` is
light.

Sizes: public navbar 28px wordmark (also under 768px), app navbar 28px
wordmark, Login 52px mark, footer 30px wordmark, 404 56px mark. Keep at least
8px clear space around the wordmark and 6px around the mark. The public navbar
trims 2px from the wordmark's left edge so the visible glyph lines up with the
hero headline, and its `/` separator is 16px.

Don't recolor the artwork, redraw it, or use the old rounded-square "R". Don't
copy these SVGs into other components; use `Logo`.

## Themes

RepoReady ships two themes. `useTheme` writes `data-theme` on `<html>` and applies `color-scheme` and
`background-color` from a `THEME_COLORS` map, keeping the two media-scoped
`theme-color` metas in sync (the no-flash script in `index.html` does the same
before paint, so there is no white flash). **Dark** is the default and covers the whole
product, including authenticated pages. **Light** is a warm cream palette used
on the public pages only: landing, login, and 404. It is produced entirely by
overriding semantic tokens under `[data-theme='light']` in `index.css` — no
component layout changes and no dark token changes. Authenticated pages stay on
the dark theme.

### Light palette (`[data-theme='light']`)

| Token | Value | Role |
| --- | --- | --- |
| `--color-bg` | `#f6f1e7` | Page background (warm cream) |
| `--color-bg-subtle` | `#f1ebde` | Alternating band sections |
| `--color-surface` | `#fcfaf4` | Cards, glass, controls |
| `--color-surface-elevated` | `#fffdf8` | Raised cards, mobile sheet |
| `--color-surface-inset` | `#ede6d6` | Code wells |
| `--color-bg-hover` | `#ece4d4` | Hover fill |
| `--color-bg-active` | `#e3dac6` | Active fill |
| `--color-border` | `#e3dac6` | Hairlines |
| `--color-border-strong` | `#877e6a` | Control outlines (≥3:1) |
| `--color-text` | `#1f1b16` | Primary text |
| `--color-text-muted` | `#5a5348` | Secondary text |
| `--color-text-subtle` | `#6c6558` | Tertiary text |
| `--color-accent-text` / `--color-accent-ring` | `--accent-700` | Links, focus rings |
| `--color-scrollbar-thumb` | `#c8b99a` | Scrollbar |
| `--shadow-card` / `-hover` / `-elevated` | `rgb(60 45 20 / 0.06–0.14)` | Warm-tinted shadows |

Rules:

- No pure `#fff` or `#000` in the light theme. The only white is the label on a
  solid accent button. Everything else is a warm off-white, cream, or taupe.
- Shadows are warm (`rgb(60 45 20 / …)`), never neutral black, so surfaces sit
  on the cream instead of cutting into it.
- Accent stays indigo. `--accent-text` and focus rings switch to `accent-700`;
  success checks use the green `--color-accent-800` (`#166534`).

### Light-only treatments

- **Hero wash:** the WebGL aurora is replaced on light by `.hero-light-wash`
  plus three blurred `.hero-blob` radial gradients — lavender `#e9defa` (40%),
  peach `#fde3cf` (35%), and mint `#d8f0e4` (25%). Drift is transform-only
  (46–58s) and disabled under `prefers-reduced-motion`. The hero dot grid uses
  `--hero-dot` (warm brown, ~6%).
- **Glass navbar:** `.nav-glass` becomes a cream layer
  (`color-mix(bg 72%)` + 18px blur + saturate) with a solid `bg` fallback and a
  `border` hairline; the mobile sheet uses `surface-elevated`.
- **Controls:** `.btn-control`, `.theme-toggle`, `.nav-control`, `.input-field`,
  and `.textarea-field` get a `surface` fill and a 1px `border-strong` outline so
  outline buttons and inputs read clearly on cream.
- **Showcase:** the panel drops its dark radial gradients for a translucent
  `surface` base with the dot grid and a vignette; cards use `surface-elevated`
  + `shadow-card`, wells use `surface-inset`, and the check chips use
  `--color-accent-800`.
- **Bands and grain:** `HowItWorks`, `Preview`, and the footer use `.landing-band`
  (`bg-subtle`) for alternating bands. A fixed, `pointer-events-none`,
  multiply-blend paper-grain overlay (`body::after`, opacity 0.06) covers public
  pages only.

### Contrast (light)

| Pair | Ratio | Result |
| --- | --- | --- |
| text on bg | 15.2:1 | pass |
| text on surface | 16.4:1 | pass |
| text-muted on bg | 6.8:1 | pass |
| text-subtle on bg | 5.1:1 | pass |
| text-subtle on surface-inset | 4.6:1 | pass |
| border-strong on surface-inset | 3.2:1 | pass |
| accent-text (`accent-700`) on bg | 7.0:1 | pass |
| white on `accent-600` button | 6.3:1 | pass |
| green check (`--color-accent-800`) on card | 6.8:1 | pass |

All text pairs clear 4.5:1 and all borders/rings clear 3:1.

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

## Dropdown menu (`Dropdown`)

The shared `components/ui/Dropdown.jsx` primitive portals the menu to
`document.body`, positions it 4px below the trigger with its right edge aligned
to the trigger's right edge, and clamps or flips it inside an 8px viewport
margin. Position is measured in a layout effect before the first visible frame,
so there is no flash or jump. `AnimatePresence` keeps the menu mounted until
the exit finishes.

Motion timing is defined once by `--dropdown-duration` in `:root`
(`frontend/src/index.css`, default `150ms`) and read by the primitive:

- **Open:** opacity `0 → 1`, scale `0.95 → 1`, y `-8px → 0`, transform-origin
  `top right`, easing `cubic-bezier(0.25, 0.1, 0.25, 1)`.
- **Close:** opacity `→ 0`, scale `→ 0.95`, no translate; same duration and
  easing.
- **Reduced motion:** opacity-only fade over 100ms; no transform.
- Only transform and opacity animate; no blur animation.

The panel is 256px wide (min 220px, max 280px), 8px padding, 16px radius, a 1px
`border` at 60%, `surface-elevated` at 95% with `backdrop-blur-sm` and a solid
fallback, plus `shadow-elevated`. Items use 4px gaps, 12px padding, 12px radius,
a transparent 1px border, a 44px minimum height on touch, and token hover/focus
fills with a faint border and small shadow. The account trigger adds a chevron
that rotates 180° over 200ms while open. The account menu contains only the
signed-in header, a GitHub profile link (opens in a new tab with
`rel="noopener noreferrer"`), a gradient divider, and the destructive sign-out
row. Preparation stays reachable from its existing page links, not this menu.

## React Bits (`frontend/src/components/reactbits/`)

| File | Used by | Notes |
| --- | --- | --- |
| `Aurora.jsx` | Landing `Hero` | Custom WebGL2 background. Lazy-loaded, public pages only, disabled on mobile and `prefers-reduced-motion`. Static radial-gradient fallback when context creation fails. `ogl` is installed but this implementation does not import it. |
| `BlurText.jsx` | Landing `Hero` | Animated headline; `trigger="load"`. |
| `StarBorder.jsx` | Landing `Hero` | Primary "Connect GitHub" CTA. |
| `SpotlightCard.jsx` | Landing `Features` | Pointer-follow spotlight on feature cards. |
| `FadeContent.jsx` | `LoginPage`, `NotFoundPage`, `ProductShowcase` | Entrance fade; reduced-motion safe. |
| `CountUp.jsx` | Dashboard, Analysis, Analyses, X-Ray, Interview, Preparation | Numeric metrics; `trigger="load"` on static summaries. |

Rules:

- Use the React Bits **JS + Tailwind** variant, saved to
  `components/reactbits/`.
- Customize via props and wrapper classes; pass colors from `brand-*` tokens.
- Do not rewrite a component's core logic unless explicitly asked.

## Landing hero label

- The "Defend your repo" pill sits above the hero headline and links to
  `#how-it-works` (smooth scroll handled by the global `scroll-padding-top`).
  It is a 34px-tall, rounded-full link with a 1px `border`, translucent
  `surface` background, and backdrop blur.
- The filled "Defend" chip uses inverted high-contrast tokens
  (`background: text`, `color: bg`), uppercase Geist Mono at 11px, weight 600,
  and 0.08em letter spacing.
- "your repo" uses Instrument Serif Italic through `--font-accent` at 18px.
  A 14px Lucide `ArrowRight` nudges 2px right on hover, and the border
  brightens. Focus uses the standard `accent-ring` outline.
- The pill fades up with `FadeContent`; the fade, transform, and arrow
  transition are disabled for `prefers-reduced-motion`. Its text stays
  ≥4.5:1 in both themes, and it remains on one line at 390px.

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
  14px from the top: `Logo` (wordmark), a muted `/`, then the nav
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
- Right cluster (`gap-2 lg:gap-2.5`): a 36px square theme toggle (the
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

## Product showcase (`ProductShowcase`)

- Lives in `components/landing/ProductShowcase.jsx` and renders below the hero
  CTAs as a `<figure id="example">`. It has `scroll-mt-24`, an `aria-label`,
  an "Example" badge, and decorative content is `aria-hidden`. The "Example"
  nav link points at `#what-you-get` (the Preview / "What you will get"
  section), not at this figure.
- The panel is the full hero container width with a 16 / 8.5 aspect ratio,
  28px radius, 1px `border`, `shadow-elevated`, and `padding: 4%`. Its
  background is CSS-only: two soft tinted radial gradients, a 22px dot grid
  over a vignette, and a solid `surface`/`bg` base. No second WebGL canvas;
  Aurora remains the page's only WebGL effect.
- Three cards sit inside the panel using CSS variables for position and size:
  the `x-ray.json` code window (main, 6.5% / 6% / 52% / 74%), the Analysis
  card (59% / 9% / 37% / 34%), and the Interview topics card
  (51% / 38% / 31% / 51%). Cards have a 20px radius, translucent `surface`
  background, 1px `border`, backdrop blur, and `shadow-elevated`; the topics
  card overlaps the analysis and main cards.
- Content is a real-shaped example, not a fake metric. The main card shows
  line-numbered `x-ray.json` with muted keys, accent strings, and subtle
  punctuation. Analysis shows three check lines ("Reading repository tree",
  "Detecting stack", "Mapping data flow") with green checks, a copy button,
  and a blinking cursor after the last line. Topics shows five rows with
  3-dot clusters and non-numeric mono meta (Defend / Trace / Verify / Review),
  with `API design` selected. Never add numeric scores or a CLI `$` prompt.
- Motion: the whole cards fade in with a stagger (0 / 180 / 320ms) using
  `FadeContent`; the analysis checks appear once in sequence when the card
  intersects; the cursor blinks. All of it is disabled for
  `prefers-reduced-motion`.
- Sizing uses `container-type: inline-size` plus `cqw`/`clamp`, so the panel
  scales with its container from 768px up. At 768–1023px the topics card is
  slightly taller and its rows tighten to keep the list inside the well. Under 768px
  the panel drops the aspect ratio and stacks main → analysis → topics with
  12px gaps. The code font is 11px on mobile so the longest line fits without
  clipping.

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
