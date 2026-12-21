import { cva } from 'class-variance-authority';
import { cn } from '../../utils/cn';

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-xs font-medium transition-colors whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'bg-brand-500/15 text-brand-400 border border-brand-500/30',
        success: 'bg-accent-500/15 text-accent-400 border border-accent-500/30',
        warning: 'bg-warning-500/15 text-warning-400 border border-warning-500/30',
        danger: 'bg-danger-500/15 text-danger-400 border border-danger-500/30',
        neutral: 'bg-bg-hover text-text-muted border border-border',
        outline: 'bg-transparent text-text-muted border border-border',
        brand: 'bg-accent-solid text-accent-on-solid',
        accent: 'bg-accent-600 text-white',
      },
      size: {
        sm: 'px-2 py-0.5 text-[10px] max-xl:text-[11px]',
        default: 'px-2.5 py-0.5 text-xs',
        lg: 'px-3 py-1 text-sm',
      },
      dot: {
        true: '',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
      dot: false,
    },
  }
);

export function Badge({ className, variant, size, dot, children, ...props }) {
  return (
    <span className={cn(badgeVariants({ variant, size, dot }), className)} {...props}>
      {dot && <span className="relative top-[1px] h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}