import { SCAN_STATUSES } from '@dataleak/shared';
import { Activity, Play, ScanSearch } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  DataTable,
  PageHeader,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSystemHealth } from '../hooks/useSystemHealth.js';

export function ScanCenterPage() {
  const { activeOrganization } = useAuth();
  const { data: health } = useSystemHealth();
  const [statusFilter, setStatusFilter] = useState('ALL');

  const redisStatus = health?.dependencies?.redis?.status ?? 'down';

  const columns = [
    { key: 'id', label: 'Scan ID' },
    { key: 'source', label: 'Target Source' },
    { key: 'status', label: 'Job Status' },
    { key: 'progress', label: 'Progress' },
    { key: 'findingsCount', label: 'Findings' },
    { key: 'createdAt', label: 'Queued At' },
    { key: 'actions', label: 'Actions' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Scan Center' },
        ]}
        title="Scan Center"
        description="Asynchronous sensitive-data scanning jobs powered by BullMQ, Redis, and Socket.IO progress streams."
        actions={
          <Button
            size="sm"
            disabled
            title="Scan execution activates with BullMQ worker in Phase 3"
          >
            <Play className="h-3.5 w-3.5" />
            Start New Scan (Phase 3)
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3 text-xs">
            <Activity className="h-4 w-4 text-accent-primary" />
            <div>
              <p className="font-medium text-ink-primary">Redis Queue &amp; Worker Infrastructure</p>
              <p className="text-ink-secondary">
                Dedicated worker orchestration &amp; Socket.IO job progress updates activate in Phase 3.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-ink-secondary">Redis Status:</span>
            <Badge value={redisStatus} />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant={statusFilter === 'ALL' ? 'secondary' : 'ghost'}
          onClick={() => setStatusFilter('ALL')}
        >
          All Jobs
        </Button>
        {SCAN_STATUSES.map((status) => (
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

      <DataTable
        columns={columns}
        rows={[]}
        emptyIcon={ScanSearch}
        emptyTitle="No scan jobs in queue"
        emptyDescription="Queued, running, completed, failed, and cancelled scan jobs will appear here with live progress updates once Phase 3 worker queues are enabled."
      />
    </div>
  );
}
