import { cva } from 'class-variance-authority';
import { cn } from '../../utils/cn';

const cardVariants = cva('rounded-xl bg-bg-card text-text', {
  variants: {
    variant: {
      default: 'border border-border shadow-card',
      subtle: 'bg-bg-elevated border border-border',
      elevated: 'shadow-elevated border border-border',
      flat: 'border border-border shadow-none',
      glass: 'glass',
      'glass-strong': 'glass-strong',
    },
    padding: {
      none: '',
      sm: 'p-4',
      default: 'p-6',
      lg: 'p-8',
    },
    hover: {
      false: '',
      true: 'transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-card-hover hover:border-border-strong',
    },
  },
  defaultVariants: {
    variant: 'default',
    padding: 'default',
    hover: false,
  },
});

export function Card({
  className,
  variant,
  padding,
  hover,
  children,
  ...props
}) {
  return (
    <div
      className={cn(cardVariants({ variant, padding, hover }), className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  ...props
}) {
  return (
    <div
      className={cn('mb-4 flex items-start justify-between gap-4', className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}) {
  return (
    <h3
      className={cn('text-base font-semibold text-text', className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}) {
  return <p className={cn('text-sm text-text-muted', className)} {...props} />;
}

export function CardContent({
  className,
  ...props
}) {
  return <div className={cn('', className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}) {
  return (
    <div
      className={cn('mt-4 flex items-center gap-3', className)}
      {...props}
    />
  );
}