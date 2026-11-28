import React from 'react';
import { cn } from '../../utils/cn';

const sizeClasses = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  default: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-lg',
};

function getInitials(name) {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function getColorFromName(name) {
  const colors = [
    'bg-brand-500',
    'bg-accent-500',
    'bg-warning-500',
    'bg-danger-500',
    'bg-brand-400',
    'bg-brand-600',
    'bg-brand-300',
    'bg-text-subtle',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

export function Avatar({ src, alt, name, size = 'default', shape = 'circle', className, ...props }) {
  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-lg';

  if (src) {
    return (
      <div
        className={cn('relative inline-block overflow-hidden bg-bg-elevated ring-1 ring-border/60', sizeClasses[size], shapeClass, className)}
        {...props}
      >
        <img
          src={src}
          alt={alt ?? name ?? 'Avatar'}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  const initials = name ? getInitials(name) : '?';
  const bgColor = name ? getColorFromName(name) : 'bg-border-strong';

  return (
    <div
      className={cn(
        'inline-flex items-center justify-center font-medium text-white ring-1 ring-border/60',
        sizeClasses[size],
        shapeClass,
        bgColor,
        className
      )}
      {...props}
      aria-label={name}
    >
      {initials}
    </div>
  );
}

export function AvatarGroup({ children, max = 4, className, ...props }) {
  const kids = Array.isArray(children) ? children : [children];
  const visible = kids.slice(0, max);
  const remaining = kids.length - max;

  return (
    <div className={cn('flex -space-x-2', className)} {...props}>
      {visible.map((child, i) =>
        React.cloneElement(child, {
          key: i,
          className: cn('ring-2 ring-bg', child.props.className),
        })
      )}
      {remaining > 0 && (
        <div
          className={cn(
            'inline-flex items-center justify-center font-medium text-text-muted bg-bg-elevated border-2 border-bg',
            sizeClasses.default,
            'rounded-full'
          )}
          aria-label={`${remaining} more`}
        >
          +{remaining}
        </div>
      )}
    </div>
  );
}