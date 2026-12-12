import { cn } from '../../utils/cn.js';

const TONE_CLASSES = {
  neutral: 'border-border-subtle bg-elevated text-ink-secondary',
  accent: 'border-accent-primary/30 bg-accent-primary/10 text-accent-primary',
  info: 'border-accent-secondary/30 bg-accent-secondary/10 text-accent-secondary',
  critical: 'border-severity-critical/30 bg-severity-critical/10 text-severity-critical',
  high: 'border-severity-high/30 bg-severity-high/10 text-severity-high',
  medium: 'border-severity-medium/30 bg-severity-medium/10 text-severity-medium',
  low: 'border-severity-low/30 bg-severity-low/10 text-severity-low',
};

const VALUE_TONE_MAP = {
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
  ADMIN: 'accent',
  ANALYST: 'info',
  DEVELOPER: 'medium',
  VIEWER: 'neutral',
  ACTIVE: 'low',
  HEALTHY: 'low',
  UP: 'low',
  ACCEPTED: 'low',
  PENDING: 'medium',
  DEGRADED: 'high',
  DOWN: 'critical',
  REVOKED: 'critical',
  EXPIRED: 'neutral',
  SUSPENDED: 'critical',
};

export function Badge({ children, tone, value, className }) {
  const resolvedTone =
    tone ?? (value ? VALUE_TONE_MAP[String(value).toUpperCase()] : null) ?? 'neutral';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide',
        TONE_CLASSES[resolvedTone] ?? TONE_CLASSES.neutral,
        className,
      )}
    >
      {children ?? value}
    </span>
  );
}
