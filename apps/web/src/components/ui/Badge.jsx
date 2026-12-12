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
  READY: 'low',
  SCANNING: 'info',
  QUEUED: 'medium',
  RUNNING: 'info',
  COMPLETED: 'low',
  FAILED: 'critical',
  CANCELLED: 'neutral',
  ERROR: 'critical',
  DISCONNECTED: 'neutral',
  OPEN: 'critical',
  IN_PROGRESS: 'info',
  RESOLVED: 'low',
  FALSE_POSITIVE: 'neutral',
  ACCEPTED_RISK: 'medium',
  DETECTED: 'neutral',
  POTENTIALLY_EXPOSED: 'medium',
  VERIFIED_EXPOSURE: 'high',
  CONFIRMED_INCIDENT: 'critical',
  CREDENTIALS: 'critical',
  PII: 'info',
  FINANCIAL: 'high',
  CONFIDENTIAL: 'medium',
  INVESTIGATING: 'info',
  REMEDIATION: 'medium',
  CLOSED: 'neutral',
  INVESTIGATION: 'info',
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
