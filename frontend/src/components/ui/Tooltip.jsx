import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/cn';

const positionStyles = {
  top: { transform: 'translate(-50%, -100%)' },
  bottom: { transform: 'translate(-50%, 0)' },
  left: { transform: 'translate(-100%, -50%)' },
  right: { transform: 'translate(0, -50%)' },
};

const arrowClasses = {
  top: 'top-full left-1/2 -translate-x-1/2 border-t-bg-card border-transparent border-4',
  bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-bg-card border-transparent border-4',
  left: 'left-full top-1/2 -translate-y-1/2 border-l-bg-card border-transparent border-4',
  right: 'right-full top-1/2 -translate-y-1/2 border-r-bg-card border-transparent border-4',
};

export function Tooltip({ content, children, position = 'top', delay = 200, className }) {
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const timeoutRef = useRef();
  const childRef = useRef(null);
  const tooltipId = useId();

  const updatePosition = useCallback(() => {
    const element = childRef.current;
    if (!element) return;

    const rect = element.getBoundingClientRect();
    const gap = 8;
    let top = 0;
    let left = 0;

    if (position === 'top') {
      top = rect.top - gap;
      left = rect.left + rect.width / 2;
    } else if (position === 'bottom') {
      top = rect.bottom + gap;
      left = rect.left + rect.width / 2;
    } else if (position === 'left') {
      top = rect.top + rect.height / 2;
      left = rect.left - gap;
    } else {
      top = rect.top + rect.height / 2;
      left = rect.right + gap;
    }

    const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    left = Math.min(Math.max(8, left), viewportWidth - 8);
    top = Math.min(Math.max(8, top), viewportHeight - 8);

    setCoords({ top, left });
  }, [position]);

  const show = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      updatePosition();
      setVisible(true);
    }, delay);
  }, [delay, updatePosition]);

  const hide = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setVisible(false);
  }, []);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!visible) return undefined;

    const handlePositionChange = () => updatePosition();
    window.addEventListener('scroll', handlePositionChange, true);
    window.addEventListener('resize', handlePositionChange);

    return () => {
      window.removeEventListener('scroll', handlePositionChange, true);
      window.removeEventListener('resize', handlePositionChange);
    };
  }, [visible, updatePosition]);

  const describedBy = visible ? tooltipId : children?.props?.['aria-describedby'];

  const child = React.isValidElement(children) ? (
    React.cloneElement(children, {
      ref: childRef,
      'aria-describedby': describedBy,
      onMouseEnter: (event) => {
        show();
        children.props.onMouseEnter?.(event);
      },
      onMouseLeave: (event) => {
        hide();
        children.props.onMouseLeave?.(event);
      },
      onFocus: (event) => {
        show();
        children.props.onFocus?.(event);
      },
      onBlur: (event) => {
        hide();
        children.props.onBlur?.(event);
      },
    })
  ) : (
    <span
      ref={childRef}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      tabIndex={0}
      aria-describedby={describedBy}
      className="inline-block"
    >
      {children}
    </span>
  );

  if (!visible) return <>{child}</>;

  return (
    <>
      {child}
      {createPortal(
        <div
          id={tooltipId}
          role="tooltip"
          style={{ top: coords.top, left: coords.left, ...positionStyles[position] }}
          className={cn(
            'pointer-events-none fixed z-[80] max-w-[min(20rem,calc(100vw-16px))] whitespace-normal break-words rounded-lg border border-border bg-bg-card px-3 py-1.5 text-xs font-medium text-text shadow-elevated animate-fade-in',
            className
          )}
        >
          {content}
          <div
            className={cn('absolute h-0 w-0 border-4', arrowClasses[position])}
            aria-hidden="true"
          />
        </div>,
        document.body
      )}
    </>
  );
}
