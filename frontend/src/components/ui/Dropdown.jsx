import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../utils/cn';
import { Button } from './Button';

const VIEWPORT_MARGIN = 8;
const DROPDOWN_EASE = [0.25, 0.1, 0.25, 1];
const DEFAULT_DURATION_MS = 150;

const getMenuItems = (container) =>
  Array.from(container?.querySelectorAll('[role="menuitem"]:not([disabled])') ?? []);

function readDropdownDuration() {
  if (typeof window === 'undefined') return DEFAULT_DURATION_MS;

  const raw = getComputedStyle(document.documentElement).getPropertyValue('--dropdown-duration').trim();
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value) || value <= 0) return DEFAULT_DURATION_MS;
  return raw.endsWith('ms') ? value : value * 1000;
}

export function Dropdown({ trigger, items, align = 'start', offset = 4, header, className }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [positioned, setPositioned] = useState(false);
  const [durationMs, setDurationMs] = useState(DEFAULT_DURATION_MS);
  const reduceMotion = useReducedMotion();
  const triggerRef = useRef(null);
  const contentRef = useRef(null);
  const focusFirstRef = useRef(false);
  const menuId = useId();

  useLayoutEffect(() => {
    setDurationMs(readDropdownDuration());
  }, []);

  const updatePosition = useCallback(() => {
    const element = triggerRef.current;
    if (!element) return;

    const menu = contentRef.current;
    const rect = element.getBoundingClientRect();
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    const menuWidth = menu?.offsetWidth || Math.min(256, viewportWidth - (VIEWPORT_MARGIN * 2));
    const menuHeight = Math.min(menu?.offsetHeight || 0, viewportHeight - (VIEWPORT_MARGIN * 2));

    let left = rect.left;
    if (align === 'center') left = rect.left + rect.width / 2 - menuWidth / 2;
    if (align === 'end') left = rect.right - menuWidth;

    left = Math.min(
      Math.max(VIEWPORT_MARGIN, left),
      Math.max(VIEWPORT_MARGIN, viewportWidth - VIEWPORT_MARGIN - menuWidth)
    );

    let top = rect.bottom + offset;
    const spaceBelow = viewportHeight - top - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - offset - VIEWPORT_MARGIN;
    if (menuHeight > spaceBelow && spaceAbove > spaceBelow) {
      top = rect.top - offset - menuHeight;
    }

    top = Math.min(
      Math.max(VIEWPORT_MARGIN, top),
      Math.max(VIEWPORT_MARGIN, viewportHeight - VIEWPORT_MARGIN - menuHeight)
    );

    setCoords((previous) =>
      previous.top === top && previous.left === left ? previous : { top, left }
    );
  }, [align, offset]);

  const openWithFocus = useCallback((focusFirst) => {
    focusFirstRef.current = focusFirst;
    setPositioned(false);
    setOpen(true);
  }, []);

  const toggle = useCallback(
    (event) => {
      if (open) {
        setOpen(false);
        return;
      }
      openWithFocus(event?.detail === 0);
    },
    [open, openWithFocus]
  );

  useLayoutEffect(() => {
    if (!open) {
      setPositioned(false);
      return;
    }

    updatePosition();
    setPositioned(true);
  }, [open, updatePosition]);

  useLayoutEffect(() => {
    if (!open || !positioned || !focusFirstRef.current) return;
    focusFirstRef.current = false;
    getMenuItems(contentRef.current)[0]?.focus();
  }, [open, positioned]);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (triggerRef.current?.contains(event.target)) return;
      if (contentRef.current?.contains(event.target)) return;
      setOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current
          ?.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
          ?.focus();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, updatePosition]);

  const handleMenuKeyDown = useCallback((event) => {
    if (event.key === 'Tab') {
      setOpen(false);
      return;
    }

    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;

    const nodes = getMenuItems(contentRef.current);
    if (!nodes.length) return;

    event.preventDefault();
    const currentIndex = nodes.indexOf(document.activeElement);
    let nextIndex;
    if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = nodes.length - 1;
    else if (event.key === 'ArrowDown') nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % nodes.length;
    else nextIndex = currentIndex <= 0 ? nodes.length - 1 : currentIndex - 1;
    nodes[nextIndex]?.focus();
  }, []);

  const duration = durationMs / 1000;
  const menuTransition = reduceMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.1, ease: DROPDOWN_EASE } },
        exit: { opacity: 0, transition: { duration: 0.1, ease: DROPDOWN_EASE } },
      }
    : {
        initial: { opacity: 0, scale: 0.95, y: -8 },
        animate: {
          opacity: 1,
          scale: 1,
          y: 0,
          transition: { duration, ease: DROPDOWN_EASE },
        },
        exit: { opacity: 0, scale: 0.95, transition: { duration, ease: DROPDOWN_EASE } },
      };

  const handleTriggerKeyDown = useCallback(
    (event, original) => {
      original?.(event);
      const isSpace = event.key === ' ' || event.key === 'Spacebar';
      const isOpenKey = event.key === 'Enter' || isSpace;
      const isArrow = event.key === 'ArrowDown' || event.key === 'ArrowUp';

      if (isArrow) event.preventDefault();

      if (open && isArrow) {
        const nodes = getMenuItems(contentRef.current);
        (event.key === 'ArrowDown' ? nodes[0] : nodes[nodes.length - 1])?.focus();
        return;
      }

      if (!open && (isOpenKey || isArrow)) {
        event.preventDefault();
        openWithFocus(true);
      }
    },
    [open, openWithFocus]
  );

  const triggerElement = React.isValidElement(trigger) ? (
    React.cloneElement(trigger, {
      onClick: (event) => {
        event.stopPropagation();
        toggle(event);
        trigger.props.onClick?.(event);
      },
      onKeyDown: (event) => handleTriggerKeyDown(event, trigger.props.onKeyDown),
      'aria-expanded': open,
      'aria-haspopup': 'menu',
      'aria-controls': menuId,
    })
  ) : (
    <Button
      variant="ghost"
      size="icon"
      onClick={(event) => {
        event.stopPropagation();
        toggle(event);
      }}
      onKeyDown={(event) => handleTriggerKeyDown(event)}
      aria-expanded={open}
      aria-haspopup="menu"
      aria-controls={menuId}
    >
      {trigger}
    </Button>
  );

  const renderItemContent = (item) => (
    <>
      {item.icon && (
        <span className="flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
          {item.icon}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
      {item.shortcut && (
        <kbd className="shrink-0 rounded bg-bg-elevated px-1.5 py-0.5 text-xs text-text-subtle">
          {item.shortcut}
        </kbd>
      )}
    </>
  );

  return (
    <div className="group relative inline-block" ref={triggerRef} data-state={open ? 'open' : 'closed'}>
      {triggerElement}

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              key="dropdown-menu"
              ref={contentRef}
              id={menuId}
              role="menu"
              onKeyDown={handleMenuKeyDown}
              initial={menuTransition.initial}
              animate={menuTransition.animate}
              exit={menuTransition.exit}
              className={cn(
                'fixed z-[70] flex w-[256px] min-w-[220px] max-w-[calc(100vw-16px)] flex-col gap-1 overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface-elevated p-2 shadow-elevated backdrop-blur-sm',
                'supports-[backdrop-filter]:bg-surface-elevated/95',
                className
              )}
              style={{
                top: coords.top,
                left: coords.left,
                maxHeight: `calc(100vh - ${VIEWPORT_MARGIN * 2}px)`,
                visibility: positioned ? 'visible' : 'hidden',
                transformOrigin: align === 'start' ? 'top left' : 'top right',
              }}
            >
              {header && <div className="min-w-0 px-1 pb-1 pt-1">{header}</div>}

              {items.map((item, index) => {
                if (item.divider) {
                  return (
                    <div
                      key={`divider-${index}`}
                      role="none"
                      className="my-3 h-px w-full bg-gradient-to-r from-transparent via-border to-transparent"
                    />
                  );
                }

                const itemClassName = cn(
                  'flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg border border-transparent px-3 py-3 text-sm font-medium',
                  'transition-[background-color,border-color,box-shadow,color] duration-200',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
                  'disabled:pointer-events-none disabled:opacity-50',
                  item.selected
                    ? 'border-border/60 bg-accent-soft text-accent-text'
                    : '',
                  item.danger
                    ? 'bg-danger-500/10 text-danger-400 hover:border-danger-500/30 hover:bg-danger-500/20 hover:text-danger-300 focus-visible:border-danger-500/30 focus-visible:bg-danger-500/20 focus-visible:text-danger-300'
                    : 'text-text hover:border-border/50 hover:bg-bg-hover hover:shadow-card focus-visible:border-border/50 focus-visible:bg-bg-hover focus-visible:shadow-card'
                );

                if (item.href) {
                  return (
                    <a
                      key={item.key ?? index}
                      role="menuitem"
                      href={item.href}
                      target={item.external ? '_blank' : undefined}
                      rel={item.external ? 'noopener noreferrer' : undefined}
                      onClick={() => setOpen(false)}
                      className={itemClassName}
                    >
                      {renderItemContent(item)}
                    </a>
                  );
                }

                return (
                  <button
                    key={item.key ?? index}
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      item.onClick?.();
                      setOpen(false);
                    }}
                    disabled={item.disabled}
                    className={itemClassName}
                    aria-disabled={item.disabled}
                  >
                    {renderItemContent(item)}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
