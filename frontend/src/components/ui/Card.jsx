import { cva } from 'class-variance-authority';
import { cn } from '../../utils/cn';
import SpotlightCard from '../reactbits/SpotlightCard';

const cardVariants = cva('text-text', {
  variants: {
    variant: {
      default: '',
      subtle: '',
      elevated: '',
      flat: '',
      glass: 'backdrop-blur-xl',
      'glass-strong': 'backdrop-blur-2xl',
    },
    padding: {
      none: 'p-0!',
      sm: 'p-4!',
      default: 'p-6! max-md:p-4!',
      lg: 'p-8! max-md:p-4!',
    },
    hover: {
      false: '',
      true: 'transition-transform duration-200 ease-out hover:-translate-y-0.5',
    },
  },
  defaultVariants: {
    variant: 'default',
    padding: 'default',
    hover: false,
  },
});

const surfaces = {
  default: {
    surface: 'var(--color-bg-card)',
    shadow: 'var(--shadow-card)',
  },
  subtle: {
    surface: 'var(--color-bg-elevated)',
    shadow: 'var(--shadow-card)',
  },
  elevated: {
    surface: 'var(--color-bg-card)',
    shadow: 'var(--shadow-elevated)',
  },
  flat: {
    surface: 'var(--color-bg-card)',
    shadow: 'none',
  },
  glass: {
    surface: 'color-mix(in srgb, var(--color-bg-card) 80%, transparent)',
    shadow: 'var(--shadow-card)',
  },
  'glass-strong': {
    surface: 'color-mix(in srgb, var(--color-bg-card) 95%, transparent)',
    shadow: 'var(--shadow-elevated)',
  },
};

const spotlightDefaults = {
  spotlightColor: 'var(--color-brand-400)',
  intensity: 0.14,
  spotlightSize: 260,
  softness: 0.72,
  borderGlow: 0.32,
  proximity: 80,
  smoothing: 0.32,
  ambient: false,
  flare: false,
  grain: 0,
};

export function Card({
  className,
  variant = 'default',
  padding,
  hover,
  style,
  children,
  ...props
}) {
  const surface = surfaces[variant] ?? surfaces.default;

  return (
    <SpotlightCard
      {...spotlightDefaults}
      className={cn('rounded-3xl! max-md:rounded-xl!', cardVariants({ variant, padding, hover }), className)}
      style={{
        '--spotlight-card-surface': surface.surface,
        '--spotlight-card-border': 'var(--color-border)',
        '--spotlight-card-shadow': surface.shadow,
        ...style,
      }}
      {...props}
    >
      {children}
    </SpotlightCard>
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
