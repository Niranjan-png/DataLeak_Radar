import { forwardRef } from 'react';
import { cn } from '../../utils/cn.js';

export function FormField({ label, htmlFor, error, hint, required = false, children, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label ? (
        <label
          htmlFor={htmlFor}
          className="block text-xs font-medium text-ink-secondary"
        >
          {label}
          {required ? <span className="ml-0.5 text-severity-critical">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="text-xs text-severity-critical" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ className, hasError = false, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'h-9 w-full rounded-md border bg-canvas px-3 text-sm text-ink-primary placeholder:text-ink-muted',
        'transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
        hasError
          ? 'border-severity-critical/60 focus:border-severity-critical focus:ring-severity-critical/20'
          : 'border-border-subtle focus:border-accent-primary focus:ring-accent-primary/20',
        className,
      )}
      {...props}
    />
  );
});

export const Textarea = forwardRef(function Textarea(
  { className, hasError = false, rows = 3, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(
        'w-full rounded-md border bg-canvas px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted',
        'transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
        hasError
          ? 'border-severity-critical/60 focus:border-severity-critical focus:ring-severity-critical/20'
          : 'border-border-subtle focus:border-accent-primary focus:ring-accent-primary/20',
        className,
      )}
      {...props}
    />
  );
});

export const Select = forwardRef(function Select(
  { className, hasError = false, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        'h-9 w-full rounded-md border bg-canvas px-3 text-sm text-ink-primary',
        'transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
        hasError
          ? 'border-severity-critical/60 focus:border-severity-critical focus:ring-severity-critical/20'
          : 'border-border-subtle focus:border-accent-primary focus:ring-accent-primary/20',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
});
