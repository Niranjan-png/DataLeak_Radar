import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { cn } from '../../utils/cn.js';

const BANNER_STYLES = {
  info: {
    container: 'border-border-strong bg-surface text-ink-primary',
    icon: Info,
    iconColor: 'text-accent-primary',
  },
  warning: {
    container: 'border-severity-medium/30 bg-severity-medium/10 text-ink-primary',
    icon: ShieldAlert,
    iconColor: 'text-severity-medium',
  },
  error: {
    container: 'border-severity-critical/30 bg-severity-critical/10 text-ink-primary',
    icon: AlertCircle,
    iconColor: 'text-severity-critical',
  },
  success: {
    container: 'border-severity-low/30 bg-severity-low/10 text-ink-primary',
    icon: CheckCircle2,
    iconColor: 'text-severity-low',
  },
};

export function AlertBanner({ variant = 'info', title, children, action, className }) {
  const style = BANNER_STYLES[variant] ?? BANNER_STYLES.info;
  const Icon = style.icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex flex-col gap-3 rounded-md border px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between',
        style.container,
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', style.iconColor)} aria-hidden="true" />
        <div>
          {title ? <p className="font-medium text-ink-primary">{title}</p> : null}
          {children ? <div className="mt-0.5 text-xs text-ink-secondary">{children}</div> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-md border border-dashed border-border-strong bg-canvas px-6 py-12 text-center',
        className,
      )}
    >
      {Icon ? (
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-border-strong bg-surface text-accent-primary">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      ) : null}
      <h3 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-secondary">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
