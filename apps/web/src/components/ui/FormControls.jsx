import { forwardRef } from 'react';
import { cn } from '../../utils/cn.js';

const CONTROL_BASE =
  'w-full rounded-md border bg-canvas text-sm text-ink-primary placeholder:text-ink-muted ' +
  'transition-[border-color,box-shadow] duration-150 focus:outline-none focus-visible:outline-none ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

const controlState = (hasError) =>
  hasError
    ? 'border-severity-critical/60 focus:border-severity-critical focus:shadow-[0_0_0_3px_rgba(255,69,69,0.18)]'
    : 'border-border-subtle hover:border-border-strong focus:border-accent-primary focus:shadow-[0_0_0_3px_rgba(245,233,0,0.14)]';

export function FormField({ label, htmlFor, error, hint, required = false, children, className }) {
  const messageId = htmlFor ? `${htmlFor}-message` : undefined;
  return (
    <div className={cn('space-y-1.5', className)}>
      {label ? (
        <label
          htmlFor={htmlFor}
          className="block text-[11px] font-medium uppercase tracking-[0.08em] text-ink-secondary"
        >
          {label}
          {required ? (
            <span className="ml-0.5 text-accent-primary" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p id={messageId} className="text-xs text-severity-critical" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ className, hasError = false, ...props }, ref) {
  return (
    <input
      ref={ref}
      aria-invalid={hasError || undefined}
      className={cn('h-9 px-3', CONTROL_BASE, controlState(hasError), className)}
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
      aria-invalid={hasError || undefined}
      className={cn('px-3 py-2', CONTROL_BASE, controlState(hasError), className)}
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
      aria-invalid={hasError || undefined}
      className={cn('h-9 px-3', CONTROL_BASE, controlState(hasError), className)}
      {...props}
    >
      {children}
    </select>
  );
});
