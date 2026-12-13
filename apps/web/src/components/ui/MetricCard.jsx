import { cn } from '../../utils/cn.js';
import { Skeleton } from './Skeleton.jsx';

/**
 * A single KPI. `emphasis` renders the Molten signature (black on hot yellow);
 * use it for at most one metric per view so it keeps its meaning.
 */
export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  toneClass = 'text-ink-secondary',
  loading = false,
  emphasis = false,
  className,
}) {
  return (
    <div
      className={cn(
        'relative flex flex-col justify-between rounded-md border px-4 py-3.5',
        emphasis
          ? 'border-accent-primary bg-accent-primary text-accent-ink'
          : 'border-border-subtle bg-surface',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'font-mono text-[10px] font-medium uppercase tracking-[0.14em]',
            emphasis ? 'text-accent-ink/70' : 'text-ink-muted',
          )}
        >
          {label}
        </span>
        {Icon ? (
          <Icon
            className={cn('h-4 w-4 shrink-0', emphasis ? 'text-accent-ink' : toneClass)}
            aria-hidden="true"
          />
        ) : null}
      </div>
      <div className="mt-3">
        {loading ? (
          <Skeleton className={cn('h-8 w-16', emphasis && 'bg-black/15')} />
        ) : (
          <p
            className={cn(
              'font-display text-[32px] font-extrabold leading-none tracking-[-0.04em] tabular-nums',
              emphasis ? 'text-accent-ink' : 'text-ink-primary',
            )}
          >
            {value}
          </p>
        )}
      </div>
      {hint ? (
        <p className={cn('mt-2 text-[11px]', emphasis ? 'text-accent-ink/70' : 'text-ink-muted')}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
