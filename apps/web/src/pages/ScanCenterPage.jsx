import { PERMISSIONS, SCAN_STATUSES } from '@dataleak/shared';
import { Activity, Ban, Eye, Play, RefreshCw, RotateCcw, ScanSearch } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  DataTable,
  Modal,
  PageHeader,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  useCancelScan,
  useDataSources,
  useRetryScan,
  useScanRealtimeUpdates,
  useScans,
  useStartScan,
} from '../hooks/useSourcesAndScans.js';
import { useSystemHealth } from '../hooks/useSystemHealth.js';

export function ScanCenterPage() {
  const { activeOrganization, activeOrganizationId, can } = useAuth();
  const { pushToast } = useToast();
  const { data: health } = useSystemHealth();

  const canReadScans = can(PERMISSIONS.SCANS_READ);
  const canStartScans = can(PERMISSIONS.SCANS_START);
  const canCancelScans = can(PERMISSIONS.SCANS_CANCEL);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [startModalOpen, setStartModalOpen] = useState(false);
  const [selectedSourceIds, setSelectedSourceIds] = useState([]);
  const [inspectedScan, setInspectedScan] = useState(null);

  const { connected: socketConnected } = useScanRealtimeUpdates(activeOrganizationId);
  const scansQuery = useScans(activeOrganizationId, { status: statusFilter }, canReadScans);
  const sourcesQuery = useDataSources(activeOrganizationId, { limit: 50 }, canStartScans);

  const startScanMutation = useStartScan(activeOrganizationId);
  const cancelScanMutation = useCancelScan(activeOrganizationId);
  const retryScanMutation = useRetryScan(activeOrganizationId);

  const scans = scansQuery.data?.scans ?? [];
  const availableSources = sourcesQuery.data?.sources ?? [];
  const redisStatus = health?.dependencies?.redis?.status ?? 'down';

  const toggleSourceSelection = (sourceId) => {
    setSelectedSourceIds((prev) =>
      prev.includes(sourceId) ? prev.filter((id) => id !== sourceId) : [...prev, sourceId],
    );
  };

  const handleStartScan = async () => {
    if (selectedSourceIds.length === 0) return;
    try {
      await startScanMutation.mutateAsync(selectedSourceIds);
      pushToast({
        variant: 'success',
        title: 'Scan job queued',
        description: `Enqueued ${selectedSourceIds.length} source(s) for background analysis.`,
      });
      setSelectedSourceIds([]);
      setStartModalOpen(false);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Unable to start scan',
        description: err.message,
      });
    }
  };

  const handleCancelScan = async (scan) => {
    try {
      await cancelScanMutation.mutateAsync(scan.id);
      pushToast({
        variant: 'info',
        title: 'Scan cancellation requested',
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Cancellation failed',
        description: err.message,
      });
    }
  };

  const handleRetryScan = async (scan) => {
    try {
      await retryScanMutation.mutateAsync(scan.id);
      pushToast({
        variant: 'success',
        title: 'Scan retried',
        description: 'A fresh scan job was queued.',
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Retry failed',
        description: err.message,
      });
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'Scan ID',
      render: (row) => (
        <span className="font-mono text-xs text-ink-primary">{row.id.slice(-8)}</span>
      ),
    },
    {
      key: 'sources',
      label: 'Sources',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => `${row.stats?.sourcesProcessed ?? 0} / ${row.stats?.sourcesTotal ?? 0}`,
    },
    {
      key: 'status',
      label: 'Job Status',
      render: (row) => <Badge value={row.status} />,
    },
    {
      key: 'progress',
      label: 'Progress',
      render: (row) => (
        <div className="w-36">
          <div className="mb-1 flex justify-between text-[11px] text-ink-secondary">
            <span className="max-w-[96px] truncate">{row.currentStage}</span>
            <span className="tabular-nums">{row.progress}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full bg-accent-primary transition-all"
              style={{ width: `${row.progress}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'parsed',
      label: 'Findings / Parsed',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Link
            to={`/findings?scanId=${row.id}`}
            className="font-medium text-accent-primary hover:underline"
          >
            {row.stats?.findingsCount ?? 0} findings
          </Link>
          <span>&bull; {row.stats?.totalSegments ?? 0} segs</span>
        </div>
      ),
    },
    {
      key: 'createdAt',
      label: 'Queued At',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => new Date(row.createdAt).toLocaleString(),
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setInspectedScan(row)}
            aria-label={`Inspect scan ${row.id}`}
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canCancelScans && (row.status === 'QUEUED' || row.status === 'RUNNING') ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={cancelScanMutation.isPending}
              onClick={() => handleCancelScan(row)}
              className="text-ink-secondary hover:text-severity-critical"
            >
              <Ban className="h-3.5 w-3.5" />
              Cancel
            </Button>
          ) : null}
          {canStartScans && (row.status === 'FAILED' || row.status === 'CANCELLED') ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={retryScanMutation.isPending}
              onClick={() => handleRetryScan(row)}
            >
              <RotateCcw className="h-3 w-3" />
              Retry
            </Button>
          ) : null}
        </div>
      ),
    },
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
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => scansQuery.refetch()}
              loading={scansQuery.isFetching}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button
              size="sm"
              disabled={!canStartScans}
              title={
                canStartScans ? 'Select data sources to scan' : 'Requires ADMIN or ANALYST role'
              }
              onClick={() => setStartModalOpen(true)}
            >
              <Play className="h-3.5 w-3.5" />
              Start New Scan
            </Button>
          </div>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3 text-xs">
            <Activity className="h-4 w-4 text-accent-primary" />
            <div>
              <p className="font-medium text-ink-primary">Redis Queue &amp; Real-Time Stream</p>
              <p className="text-ink-secondary">
                Separate BullMQ worker parses uploaded files and streams progress updates via
                Socket.IO.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5 text-ink-secondary">
              Redis: <Badge value={redisStatus} />
            </span>
            <span className="flex items-center gap-1.5 text-ink-secondary">
              Socket.IO:{' '}
              <Badge tone={socketConnected ? 'low' : 'neutral'}>
                {socketConnected ? 'Live' : 'Disconnected'}
              </Badge>
            </span>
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

      {scansQuery.isError ? (
        <AlertBanner variant="error" title="Failed to load scan jobs">
          {scansQuery.error.message}
        </AlertBanner>
      ) : (
        <DataTable
          columns={columns}
          rows={scans}
          getRowKey={(row) => row.id}
          loading={scansQuery.isLoading}
          emptyIcon={ScanSearch}
          emptyTitle="No scan jobs recorded"
          emptyDescription="Upload documents in Data Sources and click Start New Scan to enqueue asynchronous worker parsing."
        />
      )}

      {/* Start Scan Modal */}
      <Modal
        open={startModalOpen}
        onClose={() => setStartModalOpen(false)}
        title="Start asynchronous scan"
        description="Select one or more uploaded data sources to enqueue in BullMQ."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setStartModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={selectedSourceIds.length === 0}
              loading={startScanMutation.isPending}
              onClick={handleStartScan}
            >
              <Play className="h-3.5 w-3.5" />
              Enqueue Scan ({selectedSourceIds.length})
            </Button>
          </>
        }
      >
        {availableSources.length === 0 ? (
          <p className="text-xs text-ink-secondary">
            No uploaded data sources found. Upload a document in Data Sources first.
          </p>
        ) : (
          <ul className="max-h-64 space-y-2 overflow-y-auto">
            {availableSources.map((src) => {
              const checked = selectedSourceIds.includes(src.id);
              return (
                <li key={src.id}>
                  <label className="flex cursor-pointer items-center justify-between rounded-md border border-border-subtle bg-canvas px-3 py-2 text-xs hover:bg-elevated">
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSourceSelection(src.id)}
                        className="rounded border-border-subtle bg-surface text-accent-primary"
                      />
                      <span className="font-medium text-ink-primary">{src.name}</span>
                    </span>
                    <Badge value={src.status} />
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>

      {/* Scan Details Modal */}
      <Modal
        open={Boolean(inspectedScan)}
        onClose={() => setInspectedScan(null)}
        title="Scan Job Details"
        description={inspectedScan ? `Scan ID: ${inspectedScan.id}` : ''}
        maxWidth="max-w-xl"
      >
        {inspectedScan ? (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-border-subtle pb-2">
              <span className="text-ink-secondary">Status / Stage</span>
              <div className="flex items-center gap-2">
                <span className="text-ink-primary">{inspectedScan.currentStage}</span>
                <Badge value={inspectedScan.status} />
              </div>
            </div>
            {inspectedScan.errorMessage ? (
              <AlertBanner variant="error" title="Job error">
                {inspectedScan.errorMessage}
              </AlertBanner>
            ) : null}
            <div>
              <p className="mb-2 font-semibold text-ink-primary">Source Parse Results</p>
              {inspectedScan.sourceResults?.length ? (
                <ul className="space-y-2">
                  {inspectedScan.sourceResults.map((res) => (
                    <li
                      key={res.sourceId}
                      className="flex items-center justify-between rounded border border-border-subtle bg-canvas px-3 py-2"
                    >
                      <div>
                        <p className="font-medium text-ink-primary">{res.sourceName}</p>
                        {res.error ? (
                          <p className="text-severity-critical">{res.error}</p>
                        ) : (
                          <p className="text-ink-secondary">
                            {res.segmentCount} segments &bull; {res.lineCount} lines &bull;{' '}
                            {res.charCount} chars
                          </p>
                        )}
                      </div>
                      <Badge value={res.status} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-secondary">Awaiting worker execution results.</p>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
