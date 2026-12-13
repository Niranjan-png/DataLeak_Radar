import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn.js';

const VARIANT_CLASSES = {
  // Hot yellow is the single primary action colour; black text keeps AAA contrast.
  primary:
    'bg-accent-primary text-accent-ink border-accent-primary hover:bg-accent-hover hover:border-accent-hover',
  secondary:
    'bg-elevated text-ink-primary border-border-subtle hover:border-border-strong hover:bg-[#202020]',
  outline:
    'bg-transparent text-ink-primary border-border-strong hover:border-ink-primary hover:bg-elevated',
  ghost:
    'bg-transparent text-ink-secondary border-transparent hover:bg-elevated hover:text-ink-primary',
  danger:
    'bg-severity-critical/10 text-severity-critical border-severity-critical/35 hover:bg-severity-critical/20',
  // Inverse, for use on yellow surfaces (landing, auth panel).
  ink: 'bg-molten-black text-accent-primary border-molten-black hover:bg-black',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-2.5 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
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
        'inline-flex select-none items-center justify-center rounded-md border font-medium',
        'transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary',
        'disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0',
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
