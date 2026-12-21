## Morphing Menu (`MorphMenu`)

A shared component at `components/ui/MorphMenu.jsx` that replaces the hamburger/sheet below the `md` (767px) breakpoint in both the PublicNavbar and AppLayout navbars. Above `md` the component renders `null`, leaving the desktop navbar markup completely unchanged.

### Closed state
- A 44×44px (320px) square button anchored top-right of its wrapper, `border-radius: 12`, `surface-elevated` background, 1px `border` token, `shadow-lg`. 
- Centered circle-of-three-dots icon (24px, muted `text-text-muted`). 
- `aria-label="Open menu"` on the trigger button, `aria-expanded="false"`, `aria-controls` set to the panel id. 
- `pointer-events auto` when closed, `pointer-events none` while the panel is open (on the avatar). 
- Visible `:focus-visible` ring using `accent-ring` token.

### Open state (morph)
- The SAME avatar button grows in place (transform-origin `top right`). 
- Spring animates `width` (40 → min(248, 100vw - 32px)), `height` (40 → measured content height, max `calc(100dvh - 24px)`), and `border-radius` (12 → 14). 
- Timing: `type: "spring"`, damping 34, stiffness 380, mass 0.8. 
- Closed-state icon fades out + scales to 0.8 over 150ms with `pointer-events none`. 
- Content layer fades in (opacity 0 → 1, 200ms, with 80ms delay on open, no delay on close). 
- Content wrapper has a FIXED width equal to the open panel width (so measured height is correct even while panel is still narrowing). 
- `prefers-reduced-motion`: 100ms opacity fade only, instant size change, no spring.

### Content layout
- List with 2px vertical gaps, 8px padding inside the panel. 
- Each row: `flex`, 12px gap, `border-radius: 8px`, `text-sm font-medium`, 12px left padding, 8px vertical padding (min-height 44px on touch), icon 18px Lucide plus label. 
- Row entrance: each interactive row starts at `opacity: 0` and `x: 8`, goes to `opacity: 1` and `x: 0`, duration 150ms (last/destructive row 120ms), easing `cubic-bezier(0.23, 1, 0.32, 1)`, delay = 60ms + index × 20ms when opening, no delay when closing. 
- Divider: `hr` with border token, 6px vertical margin, fades in with delay 0.12 + index × 0.015. 
- Content wrapper fixed width = panel width; ResizeObserver measures height cleanly; no `layout` prop on content wrapper.

### Highlight indicator (shared between rows)
- ONE shared background (absolute inset-0, `border-radius: 8px`, `hover-surface` token; for destructive row, `danger` token at ~10% opacity). 
- ONE left bar: 3px wide, 20px tall, `border-radius: full` (fully rounded), vertically centered at the row's left edge, `foreground` color; `danger` color for destructive row. 
- Both glide between rows with spring (damping 30, stiffness 520, mass 0.8) using shared `layoutId` (Framer Motion `layoutId` on the background span and left-bar span). 
- No row highlighted until pointer or keyboard focus is on it. 
- When pointer leaves the menu, the highlight disappears. 
- Text: muted by default, `foreground` on hover/focus; destructive row is muted and turns `danger` on hover/focus (200ms transition). 
- `layoutId` elements must sit inside the panel (`overflow hidden`) and not leak outside during open/close.

### Rows
- `text-sm font-medium`, icons 18px Lucide. 
- Rows: `flex`, 12px gap, `border-radius: 8px`, small medium-weight text, 12px left padding, 8px vertical padding (min-height 44px on touch). 
- Non-interactive header row: small avatar (28px) + username (truncated with ellipsis) + "Signed in as" in muted small text above it. 
- "GitHub profile": `ExternalLink` icon, opens `https://github.com/<encodeURIComponent(username)>` in a new tab with `rel="noopener noreferrer"`. 
- Divider: 1px border token, margin 6px 0. 
- "Sign out": `LogOut` icon, keeps the existing logout call, closes the menu. 
- Aria-current `"page"` on the active row. Icons `aria-hidden`.

### Behavior and accessibility
- Uses real `<button>` and `<a>` elements (not `li` with onClick), with `role="menu"` on the list and `role="menuitem"` on the rows. 
- Trigger: `<button>` with `aria-label` ("Open menu" / "Close menu"), `aria-expanded`, `aria-controls`. 
- Panel: `<nav aria-label="Mobile">` containing real `<a>`/`<Link>` elements and `<button>`s (disclosure pattern, not `role="menu"`). 
- Hidden rows must NOT be tabbable or readable when closed: `inert` attribute on the content, `aria-hidden="true"` after exit finishes. 
- On open, move focus to the first row. Tab/Shift+Tab stay inside the panel while open. 
- Esc closes and returns focus to the trigger. 
- Enter/Space on the trigger toggles it. 
- Visible focus ring on every row. 
- While closed, the content is `inert` (not focusable, `aria-hidden`). 
- Rapid toggling must never leave it stuck half-open or half-sized. 
- Opening the account menu closes the mobile navigation sheet if it is open, and vice versa. 
- Works with touch; at 320px wide never wider than viewport, never clipped. 
- Closes on: tap/click outside, Esc, selecting any row. 
- For anchor links: close first, then smooth-scroll (with existing `scroll-margin`). 
- Touch press feedback: indicator moves to row on `pointerdown`, cleared on `pointerup/cancel`, close with highlight glide delayed ~120ms after selection. 

### Scrim
- Faint scrim: `rgba(0,0,0,.25)`, 150ms fade, rendered with `createPortal` into `document.body`. 
- Tapping the scrim closes the menu. 
- No blur, no scroll lock needed.

### Phone adaptations (deliberately differ from reference)
- Closed button 44×44 (hit area at least 44px). 
- Open width: `min(248px, 100vw - 32px)`. 
- Rows at least 44px high (touch). 
- Right edge aligned with the navbar's content edge (same padding as logo's left edge). 
- Panel `max-height: calc(100dvh - 24px)` with `overflow-y: auto`, so landscape phones (360px high) still work. 
- Height measured with ResizeObserver hook (no extra package). 
- Press feedback: on touch there is no hover. Move indicator to row on `pointerdown`, clear on `pointerup/cancel`, close ~120ms after selection so user sees the highlight glide. 
- For anchor links: close first then smooth-scroll. 
- A faint scrim: `rgba(0,0,0,.25)`, 150ms fade, `createPortal` into `document.body`. 
- Tapping the scrim closes the menu. 
- No blur, no scroll lock needed.

### Token usage
- Panel: `surface-elevated`, border token, `shadow-lg`. 
- Text: muted and `foreground` tokens. 
- Indicator: `hover-surface` token; bar = `foreground` token. 
- Danger row: danger tokens for background/bar/text. 
- Accent row: accent token for primary. 
- Must be correct in dark and light (public pages) and in the dark-pinned app.

### Layout groups
- Wrap each menu instance in `<LayoutGroup id="...">` with a unique id so the public and app menus can never share indicators.

### Z-index
- Panel is `position: absolute` inside its wrapper (not fixed). 
- Z-index above the navbar and page content. 
- Scrim `z-index` above the navbar, below modals.

### Reduced motion
- No spring and no morph: 100ms opacity fade only, panel at its final size instantly.

### Design direction
- Serious developer-tool look: consistent spacing, restrained type scale, high text/background contrast. 
- Authenticated pages are dark; public pages use a warm cream theme. 
- One effect per job; if everything moves, nothing stands out.

### Files changed
- `components/ui/MorphMenu.jsx` — new shared component
- `components/ui/index.js` — re-exports `MorphMenu`
- `components/navbar/PublicNavbar.jsx` — replaced hamburger/sheet with `<MorphMenu>` below `md` breakpoint
- `layouts/AppLayout.jsx` — replaced hamburger/sheet with `<MorphMenu>` below `md` breakpoint, removed separate mobile sheet code
- `scripts/responsive/morph-verify.mjs` — headless Chrome verification harness

### Do / Don't (MorphMenu–specific)
- Do reuse theme tokens, `cn()`, Framer Motion, Lucide icons. 
- Do keep the desktop navbar markup pixel-identical at >=1280px. 
- Do use `inert` + `aria-hidden` to hide closed content from screen readers. 
- Don't use the `layout` prop on the content wrapper (squishes text). 
- Don't import `react-use-measure`, `gsap`, `hugeicons`, or any second animation library. 
- Don't leave the menu stuck half-open on rapid toggling. 
- Don't change routes, auth, or the backend.