import { ORG_ROLES } from '@dataleak/shared';
import { Activity, Database, Server, Shield } from 'lucide-react';
import { useSystemHealth } from '../hooks/useSystemHealth.js';
import { cn } from '../utils/cn.js';

function StatusBadge({ status }) {
  const isUp = status === 'up' || status === 'healthy';
  const colorClass = isUp
    ? 'border-severity-low/30 bg-severity-low/10 text-severity-low'
    : 'border-severity-high/30 bg-severity-high/10 text-severity-high';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium uppercase tracking-wide',
        colorClass,
      )}
    >
      {status}
    </span>
  );
}

export function FoundationStatusPage() {
  const { data, isLoading, isError, error, refetch } = useSystemHealth();

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <header className="mb-8 flex items-center justify-between border-b border-border-subtle pb-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border-subtle bg-surface text-accent-primary">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-ink-primary">DataLeak Radar</h1>
            <p className="text-sm text-ink-secondary">
              Phase 1 Foundation &mdash; Vite, React, Express, MongoDB &amp; Redis
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-elevated"
        >
          Refresh Status
        </button>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-md border border-border-subtle bg-surface p-4">
          <div className="mb-2 flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span className="flex items-center gap-1.5">
              <Server className="h-4 w-4 text-accent-primary" />
              API Service
            </span>
            {data ? <StatusBadge status={data.status} /> : null}
          </div>
          <p className="text-sm text-ink-primary">
            {isLoading
              ? 'Checking API connectivity...'
              : isError
                ? error.message
                : `Connected (${data.service})`}
          </p>
        </div>

        <div className="rounded-md border border-border-subtle bg-surface p-4">
          <div className="mb-2 flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span className="flex items-center gap-1.5">
              <Database className="h-4 w-4 text-accent-secondary" />
              MongoDB Atlas / DB
            </span>
            {data?.dependencies?.mongodb ? (
              <StatusBadge status={data.dependencies.mongodb.status} />
            ) : null}
          </div>
          <p className="text-sm text-ink-primary">
            {isLoading
              ? 'Checking MongoDB...'
              : isError
                ? 'Unavailable'
                : data.dependencies.mongodb.status === 'up'
                  ? `Connected (${data.dependencies.mongodb.latencyMs} ms)`
                  : 'Disconnected'}
          </p>
        </div>

        <div className="rounded-md border border-border-subtle bg-surface p-4">
          <div className="mb-2 flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span className="flex items-center gap-1.5">
              <Activity className="h-4 w-4 text-accent-primary" />
              Redis Queue Backend
            </span>
            {data?.dependencies?.redis ? (
              <StatusBadge status={data.dependencies.redis.status} />
            ) : null}
          </div>
          <p className="text-sm text-ink-primary">
            {isLoading
              ? 'Checking Redis...'
              : isError
                ? 'Unavailable'
                : data.dependencies.redis.status === 'up'
                  ? `Connected (${data.dependencies.redis.latencyMs} ms)`
                  : 'Disconnected'}
          </p>
        </div>
      </section>

      <section className="mt-6 rounded-md border border-border-subtle bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink-primary">Configured RBAC Roles</h2>
        <p className="mt-1 text-xs text-ink-secondary">
          Loaded from <code>@dataleak/shared</code> JavaScript validation &amp; authorization
          module.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {ORG_ROLES.map((role) => (
            <span
              key={role}
              className="rounded border border-border-subtle bg-elevated px-2.5 py-1 text-xs font-medium text-ink-primary"
            >
              {role}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
