import { cn } from '../../utils/cn.js';

export function Card({ children, className }) {
  return (
    <div className={cn('rounded-md border border-border-subtle bg-surface', className)}>
      {children}
    </div>
  );
}

export function CardHeader({ children, className }) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-4 border-b border-border-subtle px-5 py-3.5',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children, className }) {
  return (
    <h2
      className={cn(
        'font-display text-[14px] font-semibold tracking-[-0.01em] text-ink-primary',
        className,
      )}
    >
      {children}
    </h2>
  );
}

export function CardDescription({ children, className }) {
  return <p className={cn('mt-0.5 text-xs text-ink-muted', className)}>{children}</p>;
}

export function CardContent({ children, className }) {
  return <div className={cn('p-5', className)}>{children}</div>;
}
