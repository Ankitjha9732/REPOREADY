import { forwardRef, useMemo } from 'react';
import { cva } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 touch-target',
  {
    variants: {
      variant: {
        default:
          'bg-live-accent-solid text-live-accent-on-solid hover:bg-live-accent-solid-hover active:bg-live-accent-solid-active shadow-sm shadow-live-accent-ring/20 focus-visible:ring-live-accent-ring disabled:bg-bg-hover disabled:text-text-subtle disabled:shadow-none',
        brand:
          'bg-live-accent-solid text-live-accent-on-solid hover:bg-live-accent-solid-hover active:bg-live-accent-solid-active shadow-sm shadow-live-accent-ring/20 focus-visible:ring-live-accent-ring disabled:bg-bg-hover disabled:text-text-subtle disabled:shadow-none',
        secondary:
          'btn-control bg-bg-elevated text-text hover:bg-bg-hover active:bg-bg-active border border-border',
        outline:
          'btn-control border border-border bg-transparent text-text hover:bg-bg-hover active:bg-bg-active',
        ghost: 'text-text-muted hover:bg-bg-hover active:bg-bg-active',
        danger: 'bg-danger-600 text-white hover:bg-danger-500 active:bg-danger-700 shadow-sm shadow-danger-500/20',
        success: 'bg-accent-600 text-white hover:bg-accent-500 active:bg-accent-700 shadow-sm shadow-accent-500/20',
      },
      size: {
        sm: 'h-8 px-3 text-xs gap-1.5 max-md:h-11 max-md:px-4 max-md:text-sm',
        default: 'h-10 px-4 gap-2 max-md:h-12 max-md:text-base',
        lg: 'h-11 px-6 text-base gap-2 max-md:h-12 max-md:text-base',
        xl: 'h-12 px-8 text-lg gap-2 max-md:h-12 max-md:px-6 max-md:text-base',
        icon: 'h-10 w-10 max-md:h-11 max-md:w-11',
        'icon-sm': 'h-8 w-8 max-md:h-11 max-md:w-11',
        'icon-lg': 'h-12 w-12',
      },
      fullWidth: {
        true: 'w-full',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
      fullWidth: false,
    },
  }
);

export const Button = forwardRef(
  ({ className, variant, size, fullWidth, isLoading, disabled, children, ...props }, ref) => {
    const isDisabled = disabled || isLoading;
    const content = useMemo(
      () =>
        isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span className="sr-only">Loading</span>
          </>
        ) : (
          children
        ),
      [isLoading, children]
    );

    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, fullWidth, className }))}
        disabled={isDisabled}
        aria-busy={isLoading ?? undefined}
        {...props}
      >
        {content}
      </button>
    );
  }
);
Button.displayName = 'Button';