import { INCIDENT_STATUSES } from '@dataleak/shared';
import { FileWarning, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import {
  Button,
  DataTable,
  Input,
  PageHeader,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';

export function IncidentCenterPage() {
  const { activeOrganization } = useAuth();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const columns = [
    { key: 'id', label: 'Incident ID' },
    { key: 'title', label: 'Title' },
    { key: 'severity', label: 'Severity' },
    { key: 'findingsCount', label: 'Linked Findings' },
    { key: 'assignee', label: 'Assigned Analyst' },
    { key: 'status', label: 'Status' },
    { key: 'updatedAt', label: 'Last Updated' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Incident Center' },
        ]}
        title="Incident Center"
        description="Coordinate exposure investigations, link validated findings, assign analysts, and track remediation."
        actions={
          <Button
            size="sm"
            disabled
            title="Incident creation and finding linkage activate in Phase 5"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Incident (Phase 5)
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={statusFilter === 'ALL' ? 'secondary' : 'ghost'}
            onClick={() => setStatusFilter('ALL')}
          >
            All
          </Button>
          {INCIDENT_STATUSES.map((status) => (
            <Button
              key={status}
              size="sm"
              variant={statusFilter === status ? 'secondary' : 'ghost'}
              onClick={() => setStatusFilter(status)}
            >
              {status}
            </Button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search incidents..."
            aria-label="Search incidents"
            className="h-8 w-52 pl-8 text-xs"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={[]}
        emptyIcon={FileWarning}
        emptyTitle="No security incidents logged"
        emptyDescription="Incident creation, finding linking, investigation/remediation notes, and timelines activate in Phase 5."
      />
    </div>
  );
}
