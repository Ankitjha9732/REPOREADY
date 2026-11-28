import { useId, useState } from 'react';
import { cn } from '../../utils/cn';
import { ChevronDown } from 'lucide-react';

export function AccordionItem({
  value: _value,
  title,
  description,
  content,
  icon,
  disabled = false,
  isOpen = false,
  onToggle,
}) {
  const baseId = useId();
  const headerId = `${baseId}-header`;
  const contentId = `${baseId}-content`;

  const headerClass = cn(
    'flex items-center justify-between gap-4 px-5 py-4 text-left w-full',
    'hover:bg-bg-hover/50 transition-colors',
    disabled && 'opacity-50 cursor-not-allowed'
  );

  return (
    <div className="border border-border rounded-xl">
      <button
        type="button"
        id={headerId}
        onClick={onToggle}
        disabled={disabled}
        className={headerClass}
        aria-expanded={isOpen}
        aria-controls={contentId}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {icon && (
            <span className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <span className="font-medium text-text">{title}</span>
            {description && (
              <p className="mt-0.5 text-sm text-text-muted">{description}</p>
            )}
          </div>
        </div>
        <span
          className={cn(
            'h-5 w-5 shrink-0 text-text-muted transition-transform',
            isOpen && 'rotate-180'
          )}
          aria-hidden="true"
        >
          <ChevronDown className="h-5 w-5" />
        </span>
      </button>
      <div
        id={contentId}
        role="region"
        aria-labelledby={headerId}
        className={cn(
          'grid transition-all duration-300 ease-out',
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="overflow-hidden">
          <div className="px-5 py-5 border-t border-border bg-bg-elevated/30">
            {content}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Accordion({ items, value, onChange, multiple = false, className, variant = 'bordered' }) {
  const [openValues, setOpenValues] = useState(
    Array.isArray(value) ? value : value ? [value] : []
  );

  const handleToggle = (itemValue) => {
    let newValues;
    if (multiple) {
      newValues = openValues.includes(itemValue)
        ? openValues.filter((v) => v !== itemValue)
        : [...openValues, itemValue];
    } else {
      newValues = openValues.includes(itemValue) ? [] : [itemValue];
    }
    setOpenValues(newValues);
    onChange?.(multiple ? newValues : newValues[0] ?? '');
  };

  return (
    <div
      className={cn(
        'space-y-3',
        variant === 'separated' ? 'border border-border rounded-xl overflow-hidden' : '',
        className
      )}
    >
      {items.map((item) => (
        <AccordionItem
          key={item.value}
          value={item.value}
          title={item.title}
          description={item.description}
          content={item.content}
          icon={item.icon}
          disabled={item.disabled}
          isOpen={openValues.includes(item.value)}
          onToggle={() => handleToggle(item.value)}
        />
      ))}
    </div>
  );
}
