import { cn } from '../../utils/cn.js';

const TONE_CLASSES = {
  neutral: 'border-border-strong bg-elevated text-ink-secondary',
  bone: 'border-ink-primary/20 bg-ink-primary/[0.06] text-ink-primary',
  accent: 'border-accent-primary/40 bg-accent-primary/10 text-accent-primary',
  info: 'border-accent-secondary/35 bg-accent-secondary/10 text-accent-secondary',
  critical: 'border-severity-critical/40 bg-severity-critical/10 text-severity-critical',
  high: 'border-severity-high/40 bg-severity-high/10 text-severity-high',
  medium: 'border-severity-medium/40 bg-severity-medium/10 text-severity-medium',
  low: 'border-severity-low/40 bg-severity-low/10 text-severity-low',
};

// Severity tones carry security meaning only. Categories and roles use neutral or accent tones.
const VALUE_TONE_MAP = {
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
  INFO: 'info',
  ADMIN: 'accent',
  ANALYST: 'info',
  DEVELOPER: 'bone',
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
  QUEUED: 'neutral',
  RUNNING: 'info',
  COMPLETED: 'low',
  FAILED: 'critical',
  CANCELLED: 'neutral',
  ERROR: 'critical',
  DISCONNECTED: 'neutral',
  OPEN: 'accent',
  IN_PROGRESS: 'info',
  RESOLVED: 'low',
  FALSE_POSITIVE: 'neutral',
  ACCEPTED_RISK: 'bone',
  DETECTED: 'neutral',
  POTENTIALLY_EXPOSED: 'medium',
  VERIFIED_EXPOSURE: 'high',
  CONFIRMED_INCIDENT: 'critical',
  CREDENTIALS: 'bone',
  PII: 'bone',
  FINANCIAL: 'bone',
  CONFIDENTIAL: 'bone',
  INVESTIGATING: 'info',
  REMEDIATION: 'medium',
  CLOSED: 'neutral',
  INVESTIGATION: 'info',
};

const DOT_TONES = new Set(['critical', 'high', 'medium', 'low']);

export function Badge({ children, tone, value, className }) {
  const resolvedTone =
    tone ?? (value ? VALUE_TONE_MAP[String(value).toUpperCase()] : null) ?? 'neutral';
  const label = children ?? (value ? String(value).replace(/_/g, ' ') : value);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border px-1.5 py-[3px] text-[10.5px] font-semibold uppercase leading-none tracking-[0.06em]',
        TONE_CLASSES[resolvedTone] ?? TONE_CLASSES.neutral,
        className,
      )}
    >
      {DOT_TONES.has(resolvedTone) ? (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      ) : null}
      {label}
    </span>
  );
}
