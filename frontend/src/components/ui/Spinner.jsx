import { cva } from 'class-variance-authority';
import { cn } from '../../utils/cn';

const spinnerVariants = cva('animate-spin rounded-full border-current border-t-transparent', {
  variants: {
    size: {
      sm: 'h-4 w-4 border-2',
      default: 'h-6 w-6 border-2',
      lg: 'h-10 w-10 border-[3px]',
      xl: 'h-14 w-14 border-[4px]',
    },
  },
  defaultVariants: {
    size: 'default',
  },
});

export function Spinner({ size, className, label = 'Loading' }) {
  return (
    <span role="status" aria-live="polite" className="inline-flex items-center gap-2">
      <span aria-hidden="true" className={cn(spinnerVariants({ size }), 'text-brand-500', className)} />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PageLoader({ label = 'Loading…', size = 'lg' }) {
  return (
    <div className="flex min-h-[40vh] w-full flex-col items-center justify-center gap-4">
      <Spinner size={size} />
      <p className="text-sm text-text-muted">{label}</p>
    </div>
  );
}

export function InlineLoader({ label, size = 'sm' }) {
  return (
    <div className="inline-flex items-center gap-2 text-sm text-text-muted">
      <Spinner size={size} />
      {label && <span>{label}</span>}
    </div>
  );
}