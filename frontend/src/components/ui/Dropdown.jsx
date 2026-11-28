import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/cn';
import { Button } from './Button';
import { Separator } from './Separator';

export function Dropdown({ trigger, items, align = 'start', offset = 4 }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);
  const contentRef = useRef(null);

  const alignTransform = {
    start: 'none',
    center: 'translateX(-50%)',
    end: 'translateX(-100%)',
  };

  const updatePosition = useCallback(() => {
    const element = triggerRef.current;
    if (!element) return;

    const rect = element.getBoundingClientRect();
    let left = rect.left;

    if (align === 'center') left = rect.left + rect.width / 2;
    if (align === 'end') left = rect.right;

    setCoords({ top: rect.bottom + offset, left });
  }, [align, offset]);

  const toggle = useCallback(() => {
    if (!open) updatePosition();
    setOpen(!open);
  }, [open, updatePosition]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (triggerRef.current?.contains(event.target)) return;
      if (contentRef.current?.contains(event.target)) return;
      setOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, updatePosition]);

  return (
    <div className="relative inline-block" ref={triggerRef}>
      {React.isValidElement(trigger) ? (
        React.cloneElement(trigger, {
          onClick: (event) => {
            event.stopPropagation();
            toggle();
            trigger.props.onClick?.(event);
          },
          'aria-expanded': open,
          'aria-haspopup': 'menu',
        })
      ) : (
        <Button
          variant="ghost"
          size="icon"
          onClick={(event) => {
            event.stopPropagation();
            toggle();
          }}
          aria-expanded={open}
          aria-haspopup="menu"
        >
          {trigger}
        </Button>
      )}

      {open &&
        createPortal(
          <div
            ref={contentRef}
            role="menu"
            className={cn(
              'fixed z-50 mt-2 min-w-[180px] rounded-lg bg-bg-card border border-border shadow-elevated animate-slide-down'
            )}
            style={{
              top: coords.top,
              left: coords.left,
              transform: alignTransform[align],
            }}
          >
            <div className="py-1.5">
              {items.map((item, index) =>
                item.divider ? (
                  <Separator key={`divider-${index}`} />
                ) : (
                  <button
                    key={index}
                    role="menuitem"
                    onClick={() => {
                      item.onClick();
                      setOpen(false);
                    }}
                    disabled={item.disabled}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2 text-sm text-text transition-colors',
                      'hover:bg-bg-hover focus:outline-none focus:bg-bg-hover',
                      'disabled:opacity-50 disabled:pointer-events-none',
                      item.danger && 'text-danger-400 hover:bg-danger-500/10'
                    )}
                    aria-disabled={item.disabled}
                  >
                    {item.icon && (
                      <span className="h-4 w-4 shrink-0" aria-hidden="true">
                        {item.icon}
                      </span>
                    )}
                    <span className="flex-1 text-left">{item.label}</span>
                    {item.shortcut && (
                      <kbd className="text-xs text-text-subtle bg-bg-elevated px-1.5 py-0.5 rounded">
                        {item.shortcut}
                      </kbd>
                    )}
                  </button>
                )
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
