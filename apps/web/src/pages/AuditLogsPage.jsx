import { AUDIT_ACTIONS } from '@dataleak/shared';
import { ScrollText, Search } from 'lucide-react';
import { useState } from 'react';
import {
  AlertBanner,
  DataTable,
  Input,
  PageHeader,
  Select,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';

export function AuditLogsPage() {
  const { activeOrganization } = useAuth();
  const [actionFilter, setActionFilter] = useState('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const columns = [
    { key: 'createdAt', label: 'Timestamp' },
    { key: 'actor', label: 'Actor' },
    { key: 'actorRole', label: 'Role' },
    { key: 'action', label: 'Action' },
    { key: 'target', label: 'Target' },
    { key: 'outcome', label: 'Outcome' },
    { key: 'requestId', label: 'Request ID' },
  ];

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

      <AlertBanner variant="info" title="Backend Audit Persistence Active">
        Authentication, token rotation, organization management, invitation, and RBAC denial events
        are already recorded in MongoDB with sensitive-key metadata redaction. The queryable{' '}
        <code>GET /api/v1/audit-logs</code> explorer connects in Phase 7.
      </AlertBanner>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by request ID or target..."
            aria-label="Filter audit logs"
            className="h-8 w-64 pl-8 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by audit action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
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
            onChange={(e) => setOutcomeFilter(e.target.value)}
            className="h-8 w-36 text-xs"
          >
            <option value="ALL">All Outcomes</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="FAILURE">FAILURE</option>
            <option value="DENIED">DENIED</option>
          </Select>
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={[]}
        emptyIcon={ScrollText}
        emptyTitle="Audit log viewer pending Phase 7 API"
        emptyDescription="The GET /api/v1/audit-logs endpoint and paginated audit log explorer will display persisted organization events in Phase 7."
      />
    </div>
  );
}
