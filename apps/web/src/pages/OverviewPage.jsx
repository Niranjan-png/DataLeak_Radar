import { EXPOSURE_CLASSIFICATIONS, PERMISSIONS } from '@dataleak/shared';
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  CheckCircle2,
  Database,
  FileWarning,
  ScanSearch,
  Server,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  MetricCard,
  PageHeader,
  Skeleton,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  useAnalyticsOverview,
  useAnalyticsTrends,
} from '../hooks/useAnalyticsAndNotifications.js';
import { useFindingsSummary } from '../hooks/useFindings.js';
import { useIncidents } from '../hooks/useIncidents.js';
import { useOrganizationMembers } from '../hooks/useOrganizations.js';
import { useScans } from '../hooks/useSourcesAndScans.js';
import { useSystemHealth } from '../hooks/useSystemHealth.js';
import {
  AXIS_TICK,
  CATEGORY_COLORS,
  CHART_COLORS,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
  SEVERITY_COLORS,
} from '../utils/chartTheme.js';
import { cn } from '../utils/cn.js';

const DASH = '—';

/** Horizontal stacked bar for a status distribution, with an accessible summary. */
function StatusPipeline({ label, segments, loading }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">{label}</p>
        <p className="font-mono text-[11px] tabular-nums text-ink-secondary">{total} total</p>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-2.5 w-full" />
      ) : (
        <div
          className="mt-3 flex h-2.5 w-full overflow-hidden rounded-sm bg-elevated"
          role="img"
          aria-label={`${label}: ${segments.map((s) => `${s.label} ${s.value}`).join(', ')}`}
        >
          {total > 0
            ? segments.map((s) =>
                s.value > 0 ? (
                  <span
                    key={s.label}
                    className={cn('h-full', s.className)}
                    style={{ width: `${(s.value / total) * 100}%` }}
                  />
                ) : null,
              )
            : null}
        </div>
      )}
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-[12px]">
            <span className={cn('h-2 w-2 shrink-0 rounded-sm', s.className)} aria-hidden="true" />
            <span className="truncate text-ink-secondary">{s.label}</span>
            <span className="ml-auto font-mono tabular-nums text-ink-primary">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChartFrame({ loading, empty, emptyLabel, height = 'h-56', children }) {
  if (loading) return <Skeleton className={cn(height, 'w-full')} />;
  if (empty) {
    return (
      <div
        className={cn(
          height,
          'flex w-full items-center justify-center rounded-sm border border-dashed border-border-subtle text-xs text-ink-muted',
        )}
      >
        {emptyLabel}
      </div>
    );
  }
  return <div className={cn(height, 'w-full')}>{children}</div>;
}

export function OverviewPage() {
  const { activeOrganization, activeOrganizationId, activeRole, can } = useAuth();
  const healthQuery = useSystemHealth();
  const canReadMembers = can(PERMISSIONS.ORG_MEMBERS_READ);
  const canReadScans = can(PERMISSIONS.SCANS_READ);
  const canReadIncidents = can(PERMISSIONS.INCIDENTS_READ);
  const canReadAnalytics = can(PERMISSIONS.ANALYTICS_READ);
  const canReadAnyFindings =
    can(PERMISSIONS.FINDINGS_READ) || can(PERMISSIONS.FINDINGS_READ_ASSIGNED);

  const membersQuery = useOrganizationMembers(activeOrganizationId, canReadMembers);
  const scansQuery = useScans(activeOrganizationId, { limit: 5 }, canReadScans);
  const incidentsQuery = useIncidents(activeOrganizationId, { limit: 50 }, canReadIncidents);
  const findingsSummaryQuery = useFindingsSummary(activeOrganizationId, canReadAnyFindings);
  const analyticsOverviewQuery = useAnalyticsOverview(activeOrganizationId, canReadAnalytics);
  const trendsQuery = useAnalyticsTrends(activeOrganizationId, 14, canReadAnalytics);
  const analyticsOverview = analyticsOverviewQuery.data?.overview;
  const analyticsLoading = canReadAnalytics && analyticsOverviewQuery.isLoading;
  const findingsLoading = canReadAnyFindings && findingsSummaryQuery.isLoading;

  const incidentList = incidentsQuery.data?.incidents ?? [];
  const openIncidentsCount =
    analyticsOverview?.incidents?.open ??
    incidentList.filter((inc) => inc.status !== 'RESOLVED' && inc.status !== 'CLOSED').length;
  const resolvedIncidentsCount =
    analyticsOverview?.incidents?.resolved ??
    incidentList.filter((inc) => inc.status === 'RESOLVED' || inc.status === 'CLOSED').length;

  const memberCount = canReadMembers
    ? (membersQuery.data?.members?.length ?? DASH)
    : activeOrganization
      ? 1
      : 0;

  const summary = findingsSummaryQuery.data?.summary;
  const recentScans = scansQuery.data?.scans ?? [];
  const totalScans = analyticsOverview?.scans?.total ?? scansQuery.data?.scans?.length ?? 0;
  const recentEvents = analyticsOverview?.recentEvents ?? [];
  const trendSeries = trendsQuery.data?.series ?? [];
  const remediationRate = analyticsOverview?.findings?.remediationRatePct ?? 0;

  const severitySeries = [
    { key: 'CRITICAL', name: 'Critical', count: summary?.bySeverity?.CRITICAL ?? 0 },
    { key: 'HIGH', name: 'High', count: summary?.bySeverity?.HIGH ?? 0 },
    { key: 'MEDIUM', name: 'Medium', count: summary?.bySeverity?.MEDIUM ?? 0 },
    { key: 'LOW', name: 'Low', count: summary?.bySeverity?.LOW ?? 0 },
  ];

  const categorySeries = [
    { key: 'CREDENTIALS', name: 'Credentials', count: summary?.byCategory?.CREDENTIALS ?? 0 },
    { key: 'PII', name: 'PII', count: summary?.byCategory?.PII ?? 0 },
    { key: 'FINANCIAL', name: 'Financial', count: summary?.byCategory?.FINANCIAL ?? 0 },
    { key: 'CONFIDENTIAL', name: 'Confidential', count: summary?.byCategory?.CONFIDENTIAL ?? 0 },
  ];

  const findingStatusSegments = [
    { label: 'Open', value: analyticsOverview?.findings?.open ?? 0, className: 'bg-accent-primary' },
    {
      label: 'In progress',
      value: analyticsOverview?.findings?.inProgress ?? 0,
      className: 'bg-accent-secondary',
    },
    { label: 'Resolved', value: analyticsOverview?.findings?.resolved ?? 0, className: 'bg-severity-low' },
    {
      label: 'Accepted risk',
      value: analyticsOverview?.findings?.acceptedRisk ?? 0,
      className: 'bg-ink-primary/70',
    },
    {
      label: 'False positive',
      value: analyticsOverview?.findings?.falsePositive ?? 0,
      className: 'bg-ink-muted',
    },
  ];

  const incidentByStatus = analyticsOverview?.incidents?.byStatus ?? {};
  const incidentStatusSegments = [
    { label: 'Open', value: incidentByStatus.OPEN ?? 0, className: 'bg-accent-primary' },
    { label: 'Investigating', value: incidentByStatus.INVESTIGATING ?? 0, className: 'bg-accent-secondary' },
    { label: 'Remediation', value: incidentByStatus.REMEDIATION ?? 0, className: 'bg-severity-medium' },
    { label: 'Resolved', value: incidentByStatus.RESOLVED ?? 0, className: 'bg-severity-low' },
    { label: 'Closed', value: incidentByStatus.CLOSED ?? 0, className: 'bg-ink-muted' },
  ];

  const health = healthQuery.data;
  const mongoStatus = health?.dependencies?.mongodb?.status ?? 'unknown';
  const redisStatus = health?.dependencies?.redis?.status ?? 'unknown';
  const avgRemediation =
    analyticsOverview?.averageRemediationHours !== null &&
    analyticsOverview?.averageRemediationHours !== undefined
      ? `${analyticsOverview.averageRemediationHours} hrs`
      : DASH;

  const recentScanColumns = [
    {
      key: 'id',
      label: 'Scan ID',
      render: (row) => <span className="font-mono text-xs">{row.id.slice(-8)}</span>,
    },
    {
      key: 'sources',
      label: 'Sources',
      cellClassName: 'font-mono text-xs tabular-nums',
      render: (row) => `${row.stats?.sourcesProcessed ?? 0}/${row.stats?.sourcesTotal ?? 0}`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge value={row.status} />,
    },
    {
      key: 'findings',
      label: 'Findings',
      cellClassName: 'font-mono text-xs tabular-nums',
      render: (row) => row.stats?.findingsCount ?? 0,
    },
    {
      key: 'timestamp',
      label: 'Started',
      cellClassName: 'text-xs text-ink-secondary',
      render: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
  ];

  const recentEventColumns = [
    {
      key: 'createdAt',
      label: 'Timestamp',
      cellClassName: 'font-mono tabular-nums text-[11px] text-ink-secondary',
      render: (row) => new Date(row.createdAt).toLocaleString(),
    },
    {
      key: 'action',
      label: 'Security Event',
      render: (row) => <code className="font-mono text-xs text-ink-primary">{row.action}</code>,
    },
    {
      key: 'targetType',
      label: 'Target',
      render: (row) => <span className="text-xs text-ink-secondary">{row.targetType}</span>,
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
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace' },
          { label: 'Overview' },
        ]}
        title="Security Posture Overview"
        description="Live exposure telemetry, scan activity and remediation progress for this organization workspace."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => healthQuery.refetch()}
              loading={healthQuery.isFetching}
            >
              <Activity className="h-3.5 w-3.5" />
              Check Health
            </Button>
            <Link to="/team">
              <Button size="sm" tabIndex={-1}>
                <Users className="h-3.5 w-3.5" />
                Manage Team
              </Button>
            </Link>
          </>
        }
      />

      {/* Posture: one signature figure, then the supporting metrics. */}
      <section aria-label="Key metrics" className="grid gap-4 xl:grid-cols-12">
        <div className="relative flex flex-col justify-between overflow-hidden rounded-md bg-accent-primary p-6 text-accent-ink xl:col-span-4">
          <div className="flex items-start justify-between">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-accent-ink/70">
              Total findings
            </p>
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="mt-6">
            {findingsLoading ? (
              <Skeleton className="h-16 w-28 bg-black/15" />
            ) : (
              <p className="font-display text-[80px] font-extrabold leading-[0.85] tracking-[-0.06em] tabular-nums">
                {summary?.total ?? 0}
              </p>
            )}
            <p className="mt-3 text-[12px] text-accent-ink/70">
              {activeRole === 'DEVELOPER' ? 'Assigned to you' : 'Organization scope'} · masked
              evidence only
            </p>
          </div>
          <div className="mt-8">
            <div className="flex items-baseline justify-between text-[12px]">
              <span className="font-medium">Remediation rate</span>
              <span className="font-mono tabular-nums">
                {canReadAnalytics ? `${remediationRate}%` : DASH}
              </span>
            </div>
            <div
              className="mt-2 h-1.5 w-full bg-black/15"
              role="progressbar"
              aria-label="Remediation rate"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={remediationRate}
            >
              <div className="h-full bg-accent-ink" style={{ width: `${remediationRate}%` }} />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:col-span-8">
          <MetricCard
            label="Critical"
            value={summary?.bySeverity?.CRITICAL ?? 0}
            hint="Immediate triage priority"
            icon={AlertOctagon}
            toneClass="text-severity-critical"
            loading={findingsLoading}
          />
          <MetricCard
            label="High-risk"
            value={summary?.bySeverity?.HIGH ?? 0}
            hint="Elevated exposure"
            icon={ShieldAlert}
            toneClass="text-severity-high"
            loading={findingsLoading}
          />
          <MetricCard
            label="Open incidents"
            value={openIncidentsCount}
            hint="Investigation & remediation"
            icon={FileWarning}
            toneClass="text-accent-primary"
            loading={canReadIncidents && incidentsQuery.isLoading}
          />
          <MetricCard
            label="Resolved incidents"
            value={resolvedIncidentsCount}
            hint="Resolved or closed"
            icon={ShieldCheck}
            toneClass="text-severity-low"
            loading={canReadIncidents && incidentsQuery.isLoading}
          />
          <MetricCard
            label="Total scans"
            value={totalScans}
            hint={`${analyticsOverview?.scans?.running ?? 0} running · ${analyticsOverview?.scans?.queued ?? 0} queued`}
            icon={ScanSearch}
            loading={canReadScans && scansQuery.isLoading}
          />
          <MetricCard
            label="Completed scans"
            value={canReadAnalytics ? (analyticsOverview?.scans?.completed ?? 0) : DASH}
            hint="Finished successfully"
            icon={CheckCircle2}
            toneClass="text-severity-low"
            loading={analyticsLoading}
          />
          <MetricCard
            label="Failed scans"
            value={canReadAnalytics ? (analyticsOverview?.scans?.failed ?? 0) : DASH}
            hint="Need a retry"
            icon={XCircle}
            toneClass="text-severity-critical"
            loading={analyticsLoading}
          />
          <MetricCard
            label="Team members"
            value={memberCount}
            hint={activeOrganization ? `Your role: ${activeRole}` : 'Create or join an organization'}
            icon={Users}
            loading={canReadMembers && membersQuery.isLoading}
          />
        </div>
      </section>

      {/* Exposure model reminder */}
      <div className="flex flex-col gap-3 rounded-md border border-border-subtle bg-surface px-5 py-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[13px] font-medium text-ink-primary">Exposure classification model</p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Sensitive data detection does not automatically confirm a breach.
          </p>
        </div>
        <ol className="flex flex-wrap items-center gap-1.5">
          {EXPOSURE_CLASSIFICATIONS.map((c, i) => (
            <li key={c} className="flex items-center gap-1.5">
              <Badge value={c} />
              {i < EXPOSURE_CLASSIFICATIONS.length - 1 ? (
                <span className="text-ink-muted" aria-hidden="true">
                  →
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      </div>

      {/* Trend + severity */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Exposure trend</CardTitle>
              <CardDescription>Findings detected vs. resolved, last 14 days</CardDescription>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-primary hover:underline"
            >
              Analytics
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            <ChartFrame
              loading={canReadAnalytics && trendsQuery.isLoading}
              empty={!canReadAnalytics}
              emptyLabel="Your role cannot view analytics"
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendSeries} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ov-detected" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_COLORS.accent} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={CHART_COLORS.accent} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
                  <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    cursor={{ stroke: CHART_COLORS.axis, strokeDasharray: '3 3' }}
                  />
                  <Area
                    name="Detected"
                    type="monotone"
                    dataKey="findingsDetected"
                    stroke={CHART_COLORS.accent}
                    strokeWidth={2}
                    fill="url(#ov-detected)"
                  />
                  <Area
                    name="Resolved"
                    type="monotone"
                    dataKey="findingsResolved"
                    stroke={SEVERITY_COLORS.LOW}
                    strokeWidth={2}
                    fill="transparent"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartFrame>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Findings by severity</CardTitle>
              <CardDescription>Redacted findings in scope</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ChartFrame loading={findingsLoading}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={severitySeries} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
                  <XAxis dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    cursor={{ fill: CHART_COLORS.cursor }}
                  />
                  <Bar name="Findings" dataKey="count" radius={[2, 2, 0, 0]} maxBarSize={40}>
                    {severitySeries.map((s) => (
                      <Cell key={s.key} fill={SEVERITY_COLORS[s.key]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartFrame>
          </CardContent>
        </Card>
      </section>

      {/* Category + remediation activity + platform */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Findings by category</CardTitle>
              <CardDescription>Credentials, PII, financial &amp; confidential</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ChartFrame loading={findingsLoading} height="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categorySeries}
                  layout="vertical"
                  margin={{ top: 0, right: 16, left: 8, bottom: 0 }}
                >
                  <CartesianGrid stroke={CHART_COLORS.grid} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={84}
                    tick={AXIS_TICK}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    cursor={{ fill: CHART_COLORS.cursor }}
                  />
                  <Bar name="Findings" dataKey="count" radius={[0, 2, 2, 0]} maxBarSize={18}>
                    {categorySeries.map((c) => (
                      <Cell key={c.key} fill={CATEGORY_COLORS[c.key]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartFrame>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Remediation activity</CardTitle>
              <CardDescription>Mean time to resolve: {avgRemediation}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {canReadAnalytics ? (
              <>
                <StatusPipeline
                  label="Finding status"
                  segments={findingStatusSegments}
                  loading={analyticsLoading}
                />
                <StatusPipeline
                  label="Incident status"
                  segments={incidentStatusSegments}
                  loading={analyticsLoading}
                />
              </>
            ) : (
              <p className="text-xs text-ink-muted">Your role cannot view remediation analytics.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Platform dependencies</CardTitle>
              <CardDescription>Live telemetry from GET /api/v1/health</CardDescription>
            </div>
            {health ? (
              <Badge value={health.status} />
            ) : (
              <Badge tone="neutral">{healthQuery.isLoading ? 'Checking' : 'Offline'}</Badge>
            )}
          </CardHeader>
          <CardContent className="divide-y divide-border-subtle py-2 text-xs">
            <div className="flex items-center justify-between py-3">
              <span className="flex items-center gap-2.5 text-ink-secondary">
                <Server className="h-3.5 w-3.5 text-ink-muted" />
                Express API
              </span>
              <Badge value={healthQuery.isError ? 'DOWN' : 'UP'} />
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="flex items-center gap-2.5 text-ink-secondary">
                <Database className="h-3.5 w-3.5 text-ink-muted" />
                MongoDB
              </span>
              <div className="flex items-center gap-2">
                {health?.dependencies?.mongodb?.latencyMs !== undefined ? (
                  <span className="font-mono tabular-nums text-[11px] text-ink-muted">
                    {health.dependencies.mongodb.latencyMs} ms
                  </span>
                ) : null}
                <Badge value={mongoStatus} />
              </div>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="flex items-center gap-2.5 text-ink-secondary">
                <Activity className="h-3.5 w-3.5 text-ink-muted" />
                Redis queue
              </span>
              <div className="flex items-center gap-2">
                {health?.dependencies?.redis?.latencyMs !== undefined ? (
                  <span className="font-mono tabular-nums text-[11px] text-ink-muted">
                    {health.dependencies.redis.latencyMs} ms
                  </span>
                ) : null}
                <Badge value={redisStatus} />
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Activity tables */}
      <section className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-display text-base font-bold tracking-[-0.02em] text-ink-primary">
                Recent scans
              </h2>
              <p className="text-xs text-ink-muted">Document &amp; repository scan jobs</p>
            </div>
            <Link to="/scans" className="text-xs font-medium text-accent-primary hover:underline">
              Open Scan Center
            </Link>
          </div>
          <DataTable
            columns={recentScanColumns}
            rows={recentScans}
            getRowKey={(row) => row.id}
            loading={canReadScans && scansQuery.isLoading}
            emptyIcon={ScanSearch}
            emptyTitle="No scan jobs recorded"
            emptyDescription="Upload documents in Data Sources and start a scan to inspect progress here."
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-display text-base font-bold tracking-[-0.02em] text-ink-primary">
                Recent security events
              </h2>
              <p className="text-xs text-ink-muted">
                {analyticsOverview?.findings?.resolved ?? 0} findings resolved to date
              </p>
            </div>
            <Link
              to="/audit-logs"
              className="text-xs font-medium text-accent-primary hover:underline"
            >
              View Audit Logs
            </Link>
          </div>
          <DataTable
            columns={recentEventColumns}
            rows={recentEvents}
            getRowKey={(row) => row.id}
            loading={analyticsLoading}
            emptyIcon={CheckCircle2}
            emptyTitle="No security events yet"
            emptyDescription="Audit events, scans, finding triage and incident transitions appear here in real time."
          />
        </div>
      </section>
    </div>
  );
}
