import { cva } from 'class-variance-authority';
import { cn } from '../../utils/cn';

const progressVariants = cva('h-full rounded-full transition-[width] duration-700 ease-[var(--ease-out-expo)]', {
  variants: {
    tone: {
      brand: 'bg-brand-500',
      success: 'bg-accent-500',
      warning: 'bg-warning-500',
      danger: 'bg-danger-500',
      neutral: 'bg-border-strong',
    },
    striped: {
      true: 'bg-gradient-to-r from-current via-current/70 to-current',
      false: '',
    },
  },
  defaultVariants: {
    tone: 'brand',
    striped: false,
  },
});

export function Progress({
  value,
  size = 'md',
  tone,
  striped,
  showLabel = false,
  label,
  animated = false,
  className,
  ...props
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('flex w-full items-center gap-3', className)}
      {...props}
    >
      <div
        className={cn(
          'w-full overflow-hidden rounded-full bg-bg-hover',
          size === 'sm' && 'h-1.5',
          size === 'md' && 'h-2',
          size === 'lg' && 'h-3',
        )}
      >
        <div
          className={cn(
            progressVariants({ tone, striped }),
            animated && 'animate-pulse-soft'
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="shrink-0 text-xs font-mono font-medium tabular-nums text-text-muted min-w-[3rem] text-right">
          {label ?? `${clamped}%`}
        </span>
      )}
    </div>
  );
}