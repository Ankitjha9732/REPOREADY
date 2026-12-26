import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../utils/cn';

// Below the `md` breakpoint (767px and under) the navbar hamburger/sheet is
// replaced by this morphing panel. At >=768px the component renders nothing,
// so the desktop navbar markup is untouched.
const MOBILE_QUERY = '(max-width: 767px)';
const CLOSED_SIZE = 44;
const OPEN_MAX_WIDTH = 248;
const VIEWPORT_GUTTER = 32;
const SELECT_CLOSE_DELAY_MS = 120;

const PANEL_SPRING = { type: 'spring', damping: 34, stiffness: 380, mass: 0.8 };
const INDICATOR_SPRING = { type: 'spring', damping: 30, stiffness: 520, mass: 0.8 };
const ROW_EASE = [0.23, 1, 0.32, 1];

const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled])';

function DotsIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8" cy="12" r="1.3" fill="currentColor" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
      <circle cx="16" cy="12" r="1.3" fill="currentColor" />
    </svg>
  );
}

function openWidthForViewport() {
  if (typeof window === 'undefined') return OPEN_MAX_WIDTH;
  // clientWidth excludes the scrollbar, so the panel never extends past the
  // visible bar the way `100vw`/innerWidth would.
  const barWidth = document.documentElement.clientWidth || window.innerWidth;
  return Math.min(OPEN_MAX_WIDTH, Math.max(CLOSED_SIZE, barWidth - VIEWPORT_GUTTER));
}

function maxHeightForViewport() {
  if (typeof window === 'undefined') return undefined;
  return Math.max(CLOSED_SIZE, window.innerHeight - 24);
}

export function MorphMenu({ label = 'Mobile', items = [], triggerIcon, className, onOpenChange }) {
  const reduceMotion = useReducedMotion();
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const panelId = `morph-menu-${rawId}`;
  const bgLayoutId = `morph-menu-${rawId}-highlight`;
  const barLayoutId = `morph-menu-${rawId}-bar`;

  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches
  );
  const [open, setOpen] = useState(false);
  const [panelWidth, setPanelWidth] = useState(openWidthForViewport);
  const [maxPanelHeight, setMaxPanelHeight] = useState(maxHeightForViewport);
  const [contentHeight, setContentHeight] = useState(0);
  const [hoverId, setHoverId] = useState(null);
  const [pressId, setPressId] = useState(null);
  const [focusId, setFocusId] = useState(null);

  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const navRef = useRef(null);
  const contentRef = useRef(null);
  const closeTimerRef = useRef(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const closeMenu = useCallback(
    (reason) => {
      clearCloseTimer();
      setOpen(false);
      setHoverId(null);
      setPressId(null);
      setFocusId(null);
      if (reason === 'escape') {
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    },
    [clearCloseTimer]
  );

  // Render nothing at/above the hamburger breakpoint.
  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setIsMobile(query.matches);
    onChange();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!isMobile && open) closeMenu('resize');
  }, [isMobile, open, closeMenu]);

  // Open width / max height follow the viewport.
  useEffect(() => {
    if (!isMobile) return undefined;
    const onResize = () => {
      setPanelWidth(openWidthForViewport());
      setMaxPanelHeight(maxHeightForViewport());
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isMobile]);

  // Measure the (fixed-width) content so the panel can animate to its height.
  useEffect(() => {
    if (!isMobile) return undefined;
    const el = contentRef.current;
    if (!el) return undefined;
    const measure = () => setContentHeight(el.scrollHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isMobile, panelWidth]);

  // Outside pointerdown and Escape close the menu.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (wrapRef.current?.contains(event.target)) return;
      closeMenu('outside');
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu('escape');
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, closeMenu]);

  // Focus the first interactive row when the menu opens.
  useEffect(() => {
    if (!open) return undefined;
    const timer = setTimeout(() => {
      const first = navRef.current?.querySelector(FOCUSABLE_SELECTOR);
      first?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(
    () => () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    },
    []
  );

  if (!isMobile) return null;

  const activeItem = items.find(
    (item) => item.active && (item.type === 'link' || item.type === 'button')
  );
  const shownId = pressId ?? hoverId ?? focusId ?? activeItem?.id ?? null;

  const openHeight =
    contentHeight > 0
      ? Math.min(contentHeight, maxPanelHeight ?? contentHeight)
      : CLOSED_SIZE;

  const toggle = () => {
    clearCloseTimer();
    if (open) {
      closeMenu('toggle');
    } else {
      setOpen(true);
    }
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
      setHoverId(null);
      setPressId(null);
      setFocusId(null);
    }, SELECT_CLOSE_DELAY_MS);
  };

  const handleHashClick = (event, item) => {
    event.preventDefault();
    closeMenu('select');
    const hash = item.href;
    setTimeout(() => {
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        try {
          window.history.replaceState(null, '', hash);
        } catch {
          // Non-fatal: scrolling already happened.
        }
      }
    }, reduceMotion ? 0 : SELECT_CLOSE_DELAY_MS);
  };

  const handleRowClick = (event, item) => {
    if (item.disabled) return;
    if (item.type === 'link' && item.href?.startsWith('#')) {
      if (item.onClick) item.onClick(event);
      handleHashClick(event, item);
      return;
    }
    if (item.onClick) item.onClick(event);
    if (!item.keepOpen) scheduleClose();
  };

  const interactiveHandlers = (item) => ({
    onMouseEnter: () => setHoverId(item.id),
    onFocus: () => setFocusId(item.id),
    onBlur: (event) => {
      if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) {
        setFocusId((current) => (current === item.id ? null : current));
      }
    },
    onPointerDown: () => setPressId(item.id),
    onPointerUp: () => setPressId((current) => (current === item.id ? null : current)),
    onPointerCancel: () => setPressId((current) => (current === item.id ? null : current)),
  });

  const handleNavKeyDown = (event) => {
    if (event.key !== 'Tab' || !navRef.current) return;
    const focusables = Array.from(navRef.current.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
      (el) => !el.hasAttribute('disabled')
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const rowVariants = (index, isLastInteractive) => ({
    open: {
      opacity: 1,
      x: 0,
      transition: reduceMotion
        ? { duration: 0 }
        : {
            duration: isLastInteractive ? 0.12 : 0.15,
            delay: 0.06 + index * 0.02,
            ease: ROW_EASE,
          },
    },
    closed: {
      opacity: 0,
      x: 8,
      transition: reduceMotion ? { duration: 0 } : { duration: 0.12, ease: ROW_EASE },
    },
  });

  const dividerVariants = (index) => ({
    open: {
      opacity: 1,
      transition: reduceMotion
        ? { duration: 0 }
        : { duration: 0.15, delay: 0.12 + index * 0.015, ease: ROW_EASE },
    },
    closed: { opacity: 0, transition: { duration: 0.12, ease: ROW_EASE } },
  });

  const lastInteractiveId = [...items]
    .reverse()
    .find((item) => item.type === 'link' || item.type === 'button')?.id;

  const renderInteractive = (item, index) => {
    const isShown = shownId === item.id;
    const isDanger = item.variant === 'danger';
    const isPrimary = item.variant === 'primary';
    const handlers = interactiveHandlers(item);

    const rowClassName = cn(
      'relative z-10 flex min-h-[44px] w-full items-center gap-3 rounded-[8px] py-2 pl-3 pr-3 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-ring disabled:pointer-events-none disabled:opacity-50',
      isPrimary
        ? 'text-text'
        : isDanger
          ? isShown
            ? 'text-danger-400'
            : 'text-text-muted'
          : isShown
            ? 'text-text'
            : 'text-text-muted'
    );
    const rowStyle = isPrimary
      ? { backgroundColor: 'color-mix(in srgb, var(--color-brand-500) 14%, transparent)' }
      : undefined;
    const tabIndexProps = open ? undefined : { tabIndex: -1 };
    const ariaCurrent = item.active ? 'page' : undefined;

    const content = (
      <>
        {item.icon && (
          <span
            aria-hidden="true"
            className="flex h-[18px] w-[18px] shrink-0 items-center justify-center [&>svg]:h-[18px] [&>svg]:w-[18px]"
          >
            {item.icon}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
      </>
    );

    let row;
    if (item.type === 'link' && item.href) {
      const href = item.href;
      if (href.startsWith('#')) {
        row = (
          <a
            href={href}
            aria-current={ariaCurrent}
            className={rowClassName}
            style={rowStyle}
            onClick={(event) => handleRowClick(event, item)}
            {...handlers}
            {...tabIndexProps}
          >
            {content}
          </a>
        );
      } else if (href.startsWith('/')) {
        row = (
          <Link
            to={href}
            aria-current={ariaCurrent}
            className={rowClassName}
            style={rowStyle}
            onClick={(event) => handleRowClick(event, item)}
            {...handlers}
            {...tabIndexProps}
          >
            {content}
          </Link>
        );
      } else {
        const external = !href.startsWith('http') ? false : item.external !== false;
        row = (
          <a
            href={href}
            aria-current={ariaCurrent}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className={rowClassName}
            style={rowStyle}
            onClick={(event) => handleRowClick(event, item)}
            {...handlers}
            {...tabIndexProps}
          >
            {content}
          </a>
        );
      }
    } else {
      row = (
        <button
          type="button"
          className={rowClassName}
          style={rowStyle}
          disabled={item.disabled}
          aria-current={ariaCurrent}
          onClick={(event) => handleRowClick(event, item)}
          {...handlers}
          {...tabIndexProps}
        >
          {content}
        </button>
      );
    }

    return (
      <motion.li
        key={item.id}
        variants={rowVariants(index, item.id === lastInteractiveId)}
        className="relative"
      >
        {isShown && (
          <>
            <motion.span
              layoutId={bgLayoutId}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 rounded-[8px]"
              animate={{
                backgroundColor: isDanger
                  ? 'color-mix(in srgb, var(--color-danger-500) 10%, transparent)'
                  : isPrimary
                    ? 'color-mix(in srgb, var(--color-brand-500) 20%, transparent)'
                    : 'var(--color-bg-hover)',
              }}
              transition={reduceMotion ? { duration: 0 } : INDICATOR_SPRING}
            />
            <motion.span
              layoutId={barLayoutId}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-1/2 z-[1] mt-[-10px] h-5 w-[3px] rounded-full"
              animate={{
                backgroundColor: isDanger
                  ? 'var(--color-danger-400)'
                  : isPrimary
                    ? 'var(--color-brand-500)'
                    : 'var(--color-text)',
              }}
              transition={reduceMotion ? { duration: 0 } : INDICATOR_SPRING}
            />
          </>
        )}
        {row}
      </motion.li>
    );
  };

  const renderHeader = (item, index) => (
    <motion.li key={item.id} variants={rowVariants(index, false)} className="relative">
      <div className="flex min-h-[44px] w-full items-center gap-3 rounded-[8px] py-2 pl-3 pr-3">
        {item.icon && (
          <span aria-hidden="true" className="flex shrink-0 items-center justify-center">
            {item.icon}
          </span>
        )}
        {item.content || (
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-text-muted">{item.sublabel ?? 'Signed in as'}</span>
            <span className="block truncate text-sm font-medium text-text">{item.label}</span>
          </span>
        )}
      </div>
    </motion.li>
  );

  return (
    <LayoutGroup id={rawId}>
      <div ref={wrapRef} className={cn('relative shrink-0', className)} style={{ width: CLOSED_SIZE, height: CLOSED_SIZE }}>
        {createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                key="morph-scrim"
                data-morph-scrim="true"
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.15 }}
                onPointerDown={() => closeMenu('scrim')}
                className="fixed inset-0 z-[35]"
                style={{ backgroundColor: 'rgba(0,0,0,.25)' }}
              />
            )}
          </AnimatePresence>,
          document.body
        )}

        <motion.div
          initial={false}
          animate={{
            width: open ? panelWidth : CLOSED_SIZE,
            height: open ? openHeight : CLOSED_SIZE,
            borderRadius: open ? 14 : 12,
          }}
          transition={reduceMotion ? { duration: 0 } : PANEL_SPRING}
          className={cn(
            'absolute right-0 top-0 z-[70] overflow-hidden border border-border bg-surface-elevated shadow-elevated',
            !open && 'max-md:border-transparent max-md:bg-transparent max-md:shadow-none'
          )}
          style={{ transformOrigin: 'top right', maxHeight: 'calc(100dvh - 24px)' }}
        >
          <button
            ref={triggerRef}
            type="button"
            onClick={toggle}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls={panelId}
            tabIndex={open ? -1 : 0}
            className="absolute -inset-px z-20 flex cursor-pointer items-center justify-center rounded-[12px] text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated max-md:pl-5"
            style={{ pointerEvents: open ? 'none' : 'auto' }}
          >
            <motion.span
              aria-hidden="true"
              className="flex items-center justify-center"
              initial={false}
              animate={
                open
                  ? { opacity: 0, scale: 0.8, transition: { duration: reduceMotion ? 0 : 0.15 } }
                  : { opacity: 1, scale: 1, transition: { duration: reduceMotion ? 0 : 0.15 } }
              }
            >
              {triggerIcon ?? <DotsIcon />}
            </motion.span>
          </button>

          <div
            className={cn(
              'scrollbar-hide absolute inset-0',
              open ? 'overflow-y-auto overflow-x-hidden' : 'overflow-hidden'
            )}
          >
            <motion.div
              ref={contentRef}
              initial="closed"
              animate={open ? 'open' : 'closed'}
              variants={{
                open: {
                  opacity: 1,
                  transition: { duration: reduceMotion ? 0.1 : 0.2, delay: reduceMotion ? 0 : 0.08 },
                },
                closed: {
                  opacity: 0,
                  transition: { duration: reduceMotion ? 0.1 : 0.15 },
                },
              }}
              inert={!open}
              aria-hidden={!open}
              className="p-2"
              style={{
                width: Math.max(CLOSED_SIZE, panelWidth - 2),
                pointerEvents: open ? 'auto' : 'none',
              }}
            >
              <nav
                id={panelId}
                ref={navRef}
                aria-label={label}
                onKeyDown={handleNavKeyDown}
                onMouseLeave={() => setHoverId(null)}
              >
                <ul className="flex flex-col gap-[2px]">
                  {items.map((item, index) => {
                    if (item.type === 'divider') {
                      return (
                        <motion.li key={item.id ?? `divider-${index}`} aria-hidden="true">
                          <motion.hr
                            variants={dividerVariants(index)}
                            className="my-[6px] h-px border-0 bg-border"
                          />
                        </motion.li>
                      );
                    }
                    if (item.type === 'header') return renderHeader(item, index);
                    return renderInteractive(item, index);
                  })}
                </ul>
              </nav>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </LayoutGroup>
  );
}
