import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn.js';

const VARIANT_CLASSES = {
  primary:
    'bg-accent-primary text-white border-transparent hover:bg-accent-hover focus-visible:ring-accent-primary/40',
  secondary:
    'bg-elevated text-ink-primary border-border-subtle hover:border-border-strong hover:bg-[#1e2d48] focus-visible:ring-accent-primary/30',
  outline:
    'bg-transparent text-ink-primary border-border-subtle hover:bg-elevated hover:border-border-strong focus-visible:ring-accent-primary/30',
  ghost:
    'bg-transparent text-ink-secondary border-transparent hover:bg-elevated hover:text-ink-primary focus-visible:ring-accent-primary/30',
  danger:
    'bg-severity-critical/15 text-severity-critical border-severity-critical/30 hover:bg-severity-critical/25 focus-visible:ring-severity-critical/40',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-2.5 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-10 px-4 text-sm gap-2',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className,
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center rounded-md border font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
        VARIANT_CLASSES[variant] ?? VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] ?? SIZE_CLASSES.md,
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
