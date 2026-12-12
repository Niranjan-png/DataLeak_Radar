import { AUDIT_ACTIONS, PERMISSIONS } from '@dataleak/shared';
import { ScrollText, Search } from 'lucide-react';
import { useState } from 'react';
import {
  AlertBanner,
  Badge,
  Button,
  DataTable,
  Input,
  PageHeader,
  Select,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useAuditLogs } from '../hooks/useAnalyticsAndNotifications.js';

export function AuditLogsPage() {
  const { activeOrganization, activeOrganizationId, can } = useAuth();
  const canReadAudit = can(PERMISSIONS.AUDIT_READ);

  const [actionFilter, setActionFilter] = useState('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const auditQuery = useAuditLogs(
    activeOrganizationId,
    {
      page,
      limit: 20,
      action: actionFilter !== 'ALL' ? actionFilter : undefined,
      outcome: outcomeFilter !== 'ALL' ? outcomeFilter : undefined,
      search: search.trim() || undefined,
    },
    canReadAudit,
  );

  const logs = auditQuery.data?.auditLogs ?? [];
  const meta = auditQuery.data?.meta;

  const columns = [
    {
      key: 'createdAt',
      label: 'Timestamp',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => new Date(row.createdAt).toLocaleString(),
    },
    {
      key: 'actor',
      label: 'Actor',
      render: (row) =>
        row.actor ? (
          <div>
            <p className="text-xs font-medium text-ink-primary">{row.actor.name}</p>
            {row.actor.email ? (
              <p className="text-[11px] text-ink-muted">{row.actor.email}</p>
            ) : null}
          </div>
        ) : (
          <span className="text-xs text-ink-muted">System / Webhook</span>
        ),
    },
    {
      key: 'actorRole',
      label: 'Role',
      render: (row) =>
        row.actorRole ? <Badge value={row.actorRole} /> : <Badge tone="neutral">SYSTEM</Badge>,
    },
    {
      key: 'action',
      label: 'Action',
      render: (row) => <code className="font-mono text-xs text-ink-primary">{row.action}</code>,
    },
    {
      key: 'target',
      label: 'Target',
      render: (row) => (
        <div className="text-xs">
          <span className="text-ink-primary">{row.targetType}</span>
          {row.targetId ? (
            <span className="ml-1.5 font-mono text-[11px] text-ink-muted">
              {row.targetId.slice(-8)}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'outcome',
      label: 'Outcome',
      render: (row) => (
        <Badge
          tone={row.outcome === 'SUCCESS' ? 'low' : row.outcome === 'DENIED' ? 'critical' : 'high'}
        >
          {row.outcome}
        </Badge>
      ),
    },
    {
      key: 'requestId',
      label: 'Request ID',
      cellClassName: 'font-mono text-[11px] text-ink-muted',
      render: (row) => (row.requestId ? row.requestId.slice(0, 12) : '—'),
    },
  ];

  if (!canReadAudit) {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
            { label: 'Audit Logs' },
          ]}
          title="Audit Logs"
          description="Immutable security and administrative event trail scoped to your organization."
        />
        <AlertBanner variant="warning" title="Permission restricted">
          Audit logs require ADMIN or ANALYST permissions (`audit:read`).
        </AlertBanner>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Audit Logs' },
        ]}
        title="Audit Logs"
        description="Immutable, secret-redacted security and administrative event trail scoped to your organization."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Filter by request ID, action, or target..."
            aria-label="Filter audit logs"
            className="h-8 w-64 pl-8 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by audit action"
            value={actionFilter}
            onChange={(e) => {
              setPage(1);
              setActionFilter(e.target.value);
            }}
            className="h-8 w-52 text-xs"
          >
            <option value="ALL">All Actions</option>
            {Object.values(AUDIT_ACTIONS).map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by outcome"
            value={outcomeFilter}
            onChange={(e) => {
              setPage(1);
              setOutcomeFilter(e.target.value);
            }}
            className="h-8 w-36 text-xs"
          >
            <option value="ALL">All Outcomes</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="FAILURE">FAILURE</option>
            <option value="DENIED">DENIED</option>
          </Select>
        </div>
      </div>

      {auditQuery.isError ? (
        <AlertBanner variant="error" title="Failed to load audit logs">
          {auditQuery.error.message}
        </AlertBanner>
      ) : (
        <DataTable
          columns={columns}
          rows={logs}
          getRowKey={(row) => row.id}
          loading={auditQuery.isLoading}
          emptyIcon={ScrollText}
          emptyTitle="No audit events match this filter"
          emptyDescription="Security actions such as authentication, scans, finding triage, incidents, and GitHub operations appear here automatically."
        />
      )}

      {meta && meta.totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-ink-secondary">
          <span className="tabular-nums">
            Page {meta.page} of {meta.totalPages} ({meta.total} events)
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={meta.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={meta.page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
