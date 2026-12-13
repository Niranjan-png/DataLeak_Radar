import {
  EXPOSURE_CLASSIFICATIONS,
  FINDING_CATEGORIES,
  FINDING_STATUSES,
  PERMISSIONS,
  SEVERITY_LEVELS,
} from '@dataleak/shared';
import { ChevronLeft, ChevronRight, ExternalLink, Search, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertBanner,
  Badge,
  Button,
  DataTable,
  Input,
  MetricCard,
  PageHeader,
  Select,
} from '../components/ui/index.js';
import { cn } from '../utils/cn.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useFindings, useFindingsSummary } from '../hooks/useFindings.js';

function formatShortDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function FindingsPage() {
  const { activeOrganization, activeOrganizationId, activeRole, can } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const scanIdFilter = searchParams.get('scanId') || '';

  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [sortBy, setSortBy] = useState('riskScore');
  const [page, setPage] = useState(1);

  const canReadAnyFindings =
    can(PERMISSIONS.FINDINGS_READ) || can(PERMISSIONS.FINDINGS_READ_ASSIGNED);

  const findingsQuery = useFindings(
    activeOrganizationId,
    {
      page,
      limit: 20,
      severity,
      category,
      status,
      sortBy,
      sortOrder: 'desc',
      search: search.trim() || undefined,
      scanId: scanIdFilter || undefined,
    },
    canReadAnyFindings,
  );

  const summaryQuery = useFindingsSummary(activeOrganizationId, canReadAnyFindings);

  const findings = findingsQuery.data?.findings ?? [];
  const summary = summaryQuery.data?.summary;

  const columns = [
    {
      key: 'id',
      label: 'Finding ID',
      render: (row) => (
        <Link
          to={`/findings/${row.id}`}
          className="inline-flex items-center gap-1 font-mono text-xs font-medium text-accent-primary hover:underline"
        >
          {row.id.slice(-8)}
          <ExternalLink className="h-3 w-3" />
        </Link>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      render: (row) => <Badge value={row.category} />,
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (row) => <Badge value={row.severity} />,
    },
    {
      key: 'riskScore',
      label: 'Risk Score',
      cellClassName: 'tabular-nums text-xs font-semibold text-ink-primary',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs tabular-nums text-ink-primary">
            {`${row.riskScore} / 100`}
          </span>
          <span className="h-1 w-12 bg-elevated" aria-hidden="true">
            <span
              className={cn(
                'block h-full',
                row.riskScore >= 80
                  ? 'bg-severity-critical'
                  : row.riskScore >= 60
                    ? 'bg-severity-high'
                    : row.riskScore >= 40
                      ? 'bg-severity-medium'
                      : 'bg-severity-low',
              )}
              style={{ width: `${Math.min(100, row.riskScore)}%` }}
            />
          </span>
        </div>
      ),
    },
    {
      key: 'confidence',
      label: 'Confidence',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => `${row.confidence}%`,
    },
    {
      key: 'source',
      label: 'Source',
      render: (row) => (
        <span className="max-w-[140px] truncate text-xs text-ink-primary">
          {row.sourceName ?? 'Document'}
        </span>
      ),
    },
    {
      key: 'filePath',
      label: 'File Path',
      render: (row) => (
        <span className="font-mono text-xs text-ink-secondary">
          {row.filePath}
          {row.lineNumber ? `:${row.lineNumber}` : ''}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge value={row.status} />,
    },
    {
      key: 'firstDetectedAt',
      label: 'First Detected',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => formatShortDate(row.firstDetectedAt),
    },
    {
      key: 'lastDetectedAt',
      label: 'Last Detected',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
      render: (row) => formatShortDate(row.lastDetectedAt),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Findings' },
        ]}
        title="Findings Explorer"
        description="Redacted sensitive-data detections, explainable risk intelligence, and triage workflows."
        actions={
          scanIdFilter ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                searchParams.delete('scanId');
                setSearchParams(searchParams);
              }}
            >
              Clear Scan Filter
            </Button>
          ) : null
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Findings"
          value={summary?.total ?? 0}
          hint={activeRole === 'DEVELOPER' ? 'Assigned to you' : 'Organization scope'}
          loading={summaryQuery.isLoading}
        />
        <MetricCard
          label="Critical"
          value={summary?.bySeverity?.CRITICAL ?? 0}
          toneClass="text-severity-critical"
          loading={summaryQuery.isLoading}
        />
        <MetricCard
          label="High"
          value={summary?.bySeverity?.HIGH ?? 0}
          toneClass="text-severity-high"
          loading={summaryQuery.isLoading}
        />
        <MetricCard
          label="Open / In Progress"
          value={(summary?.byStatus?.OPEN ?? 0) + (summary?.byStatus?.IN_PROGRESS ?? 0)}
          toneClass="text-accent-secondary"
          loading={summaryQuery.isLoading}
        />
      </section>

      <AlertBanner variant="info" title="Redacted Evidence & HMAC Correlation Guarantee">
        Raw secrets are never exposed in Findings Explorer or persisted in ordinary records.
        Correlation uses keyed HMAC fingerprints, and classifications distinguish{' '}
        <span className="font-mono text-[11px] text-ink-primary">
          {EXPOSURE_CLASSIFICATIONS.join(' / ')}
        </span>
        .
      </AlertBanner>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search rule ID, file path, or redacted snippet..."
            aria-label="Search findings"
            className="h-8 w-72 pl-8 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by severity"
            value={severity}
            onChange={(e) => {
              setSeverity(e.target.value);
              setPage(1);
            }}
            className="h-8 w-36 text-xs"
          >
            <option value="ALL">All Severities</option>
            {SEVERITY_LEVELS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="h-8 w-40 text-xs"
          >
            <option value="ALL">All Categories</option>
            {FINDING_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-8 w-40 text-xs"
          >
            <option value="ALL">All Statuses</option>
            {FINDING_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Sort findings"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-8 w-36 text-xs"
          >
            <option value="riskScore">Sort: Risk Score</option>
            <option value="severity">Sort: Severity</option>
            <option value="lastDetectedAt">Sort: Last Seen</option>
            <option value="firstDetectedAt">Sort: First Seen</option>
          </Select>
        </div>
      </div>

      {findingsQuery.isError ? (
        <AlertBanner variant="error" title="Unable to load findings">
          {findingsQuery.error.message}
        </AlertBanner>
      ) : (
        <DataTable
          columns={columns}
          rows={findings}
          getRowKey={(row) => row.id}
          loading={findingsQuery.isLoading}
          emptyIcon={ShieldAlert}
          emptyTitle="No matching findings"
          emptyDescription={
            activeRole === 'DEVELOPER'
              ? 'No findings are currently assigned to your account.'
              : 'Upload and scan a document in Data Sources / Scan Center to inspect redacted detections and risk breakdowns.'
          }
        />
      )}

      {findings.length > 0 ? (
        <div className="flex items-center justify-between text-xs text-ink-secondary">
          <span>
            Showing page {page} ({findings.length} record(s))
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={findings.length < 20}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
