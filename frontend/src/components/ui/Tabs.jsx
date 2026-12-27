import { createContext, useContext } from 'react';
import { cn } from '../../utils/cn';

const TabsContext = createContext(null);

export function Tabs({ tabs, value, onChange, className, variant = 'line', fullWidth = false }) {
  const variantStyles = {
    line: 'border-b border-border',
    enclosed: 'bg-bg-elevated rounded-lg p-1',
    soft: 'bg-transparent',
    pills: 'bg-transparent',
  };

  const tabStyles = {
    line: 'border-b-2 border-transparent hover:border-accent-ring/50 data-[state=active]:border-accent-ring',
    enclosed: 'rounded-md data-[state=active]:bg-bg-card data-[state=active]:shadow-card',
    soft: 'rounded-lg data-[state=active]:bg-accent-soft data-[state=active]:text-accent-text',
    pills: 'rounded-lg data-[state=active]:bg-accent-solid data-[state=active]:text-accent-on-solid',
  };

  const baseTabClass = cn(
    'relative inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium transition-all duration-200 max-xl:shrink-0 max-md:min-h-11 max-md:py-3 touch-target',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
    'disabled:opacity-50 disabled:pointer-events-none',
    tabStyles[variant]
  );

  return (
    <TabsContext.Provider value={value}>
      <div
        className={cn('flex gap-1 max-xl:overflow-x-auto max-xl:overscroll-x-contain', variantStyles[variant], fullWidth && 'w-full', className)}
        role="tablist"
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          const enabledTabs = tabs.filter((tab) => !tab.disabled);
          if (!enabledTabs.length) return;
          event.preventDefault();
          const currentIndex = enabledTabs.findIndex((tab) => tab.value === value);
          let nextIndex = currentIndex;
          if (event.key === 'Home') nextIndex = 0;
          else if (event.key === 'End') nextIndex = enabledTabs.length - 1;
          else if (event.key === 'ArrowRight') nextIndex = (Math.max(currentIndex, 0) + 1) % enabledTabs.length;
          else nextIndex = currentIndex <= 0 ? enabledTabs.length - 1 : currentIndex - 1;
          const next = enabledTabs[nextIndex];
          onChange?.(next.value);
          document.getElementById(`tab-${next.value}`)?.focus();
        }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={value === tab.value}
            aria-controls={`panel-${tab.value}`}
            id={`tab-${tab.value}`}
            onClick={() => !tab.disabled && onChange?.(tab.value)}
            disabled={tab.disabled}
            data-state={value === tab.value ? 'active' : 'inactive'}
            className={cn(baseTabClass, tab.disabled && 'cursor-not-allowed')}
          >
            {tab.icon && (
              <span className="h-4 w-4" aria-hidden="true">
                {tab.icon}
              </span>
            )}
            {tab.label}
            {tab.badge && (
              <span
                className={cn(
                  'ml-1.5 px-1.5 py-0.5 text-[10px] max-xl:text-[11px] font-medium rounded-full',
                  variant === 'pills' && value === tab.value
                    ? 'bg-white/20 text-white'
                    : 'bg-bg-elevated text-text-muted'
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>
    </TabsContext.Provider>
  );
}

export function TabPanels({ children, className }) {
  return <div className={cn('animate-fade-in', className)}>{children}</div>;
}

export function TabPanel({ value, children, className }) {
  const activeValue = useContext(TabsContext);

  if (activeValue !== value) return null;

  return (
    <div
      role="tabpanel"
      id={`panel-${value}`}
      aria-labelledby={`tab-${value}`}
      className={cn('animate-slide-up', className)}
    >
      {children}
    </div>
  );
}
