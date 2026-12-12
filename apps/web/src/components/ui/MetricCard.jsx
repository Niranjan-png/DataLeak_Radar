import { cn } from '../../utils/cn.js';
import { Skeleton } from './Skeleton.jsx';

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  toneClass = 'text-accent-primary',
  loading = false,
}) {
  return (
    <div className="rounded-md border border-border-subtle bg-surface px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink-secondary">{label}</span>
        {Icon ? <Icon className={cn('h-4 w-4 shrink-0', toneClass)} aria-hidden="true" /> : null}
      </div>
      <div className="mt-2">
        {loading ? (
          <Skeleton className="h-7 w-20" />
        ) : (
          <p className="text-2xl font-semibold tabular-nums tracking-tight text-ink-primary">
            {value}
          </p>
        )}
      </div>
      {hint ? <p className="mt-1 text-[11px] text-ink-muted">{hint}</p> : null}
    </div>
  );
}
