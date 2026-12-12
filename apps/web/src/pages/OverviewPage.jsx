import { EXPOSURE_CLASSIFICATIONS, PERMISSIONS } from '@dataleak/shared';
import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  Database,
  ScanSearch,
  Server,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertBanner,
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
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useAnalyticsOverview } from '../hooks/useAnalyticsAndNotifications.js';
import { useFindingsSummary } from '../hooks/useFindings.js';
import { useIncidents } from '../hooks/useIncidents.js';
import { useOrganizationMembers } from '../hooks/useOrganizations.js';
import { useScans } from '../hooks/useSourcesAndScans.js';
import { useSystemHealth } from '../hooks/useSystemHealth.js';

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
  const analyticsOverview = analyticsOverviewQuery.data?.overview;

  const openIncidentsCount =
    analyticsOverview?.incidents?.open ??
    (incidentsQuery.data?.incidents ?? []).filter(
      (inc) => inc.status !== 'RESOLVED' && inc.status !== 'CLOSED',
    ).length;

  const memberCount = canReadMembers
    ? (membersQuery.data?.members?.length ?? '—')
    : activeOrganization
      ? 1
      : 0;

  const summary = findingsSummaryQuery.data?.summary;
  const recentScans = scansQuery.data?.scans ?? [];
  const totalScans = analyticsOverview?.scans?.total ?? scansQuery.data?.scans?.length ?? 0;
  const recentEvents = analyticsOverview?.recentEvents ?? [];

  const severitySeries = [
    { name: 'Critical', count: summary?.bySeverity?.CRITICAL ?? 0 },
    { name: 'High', count: summary?.bySeverity?.HIGH ?? 0 },
    { name: 'Medium', count: summary?.bySeverity?.MEDIUM ?? 0 },
    { name: 'Low', count: summary?.bySeverity?.LOW ?? 0 },
  ];

  const categorySeries = [
    { name: 'Credentials', count: summary?.byCategory?.CREDENTIALS ?? 0 },
    { name: 'PII', count: summary?.byCategory?.PII ?? 0 },
    { name: 'Financial', count: summary?.byCategory?.FINANCIAL ?? 0 },
    { name: 'Confidential', count: summary?.byCategory?.CONFIDENTIAL ?? 0 },
  ];

  const health = healthQuery.data;
  const mongoStatus = health?.dependencies?.mongodb?.status ?? 'unknown';
  const redisStatus = health?.dependencies?.redis?.status ?? 'unknown';

  const recentScanColumns = [
    {
      key: 'id',
      label: 'Scan ID',
      render: (row) => <span className="font-mono text-xs">{row.id.slice(-8)}</span>,
    },
    {
      key: 'sources',
      label: 'Sources',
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
      render: (row) => row.stats?.findingsCount ?? 0,
    },
    {
      key: 'timestamp',
      label: 'Started',
      render: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
  ];

  const recentEventColumns = [
    {
      key: 'createdAt',
      label: 'Timestamp',
      cellClassName: 'tabular-nums text-xs text-ink-secondary',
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
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace' },
          { label: 'Overview' },
        ]}
        title="Security Posture Overview"
        description="Real-time operational health, tenant workspace status, and sensitive-data exposure telemetry."
        actions={
          <div className="flex items-center gap-2">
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
              <Button size="sm">
                <Users className="h-3.5 w-3.5" />
                Manage Team
              </Button>
            </Link>
          </div>
        }
      />

      {/* Core Metrics Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <MetricCard
          label="Total Scans"
          value={totalScans}
          hint="Recent scan jobs"
          icon={ScanSearch}
          toneClass="text-accent-primary"
          loading={canReadScans && scansQuery.isLoading}
        />
        <MetricCard
          label="Total Findings"
          value={summary?.total ?? 0}
          hint={activeRole === 'DEVELOPER' ? 'Assigned to you' : 'Organization scope'}
          icon={ShieldAlert}
          toneClass="text-accent-secondary"
          loading={canReadAnyFindings && findingsSummaryQuery.isLoading}
        />
        <MetricCard
          label="Critical Findings"
          value={summary?.bySeverity?.CRITICAL ?? 0}
          hint="Immediate triage priority"
          icon={AlertOctagon}
          toneClass="text-severity-critical"
          loading={canReadAnyFindings && findingsSummaryQuery.isLoading}
        />
        <MetricCard
          label="High-Risk Findings"
          value={summary?.bySeverity?.HIGH ?? 0}
          hint="Elevated exposure"
          icon={ShieldAlert}
          toneClass="text-severity-high"
          loading={canReadAnyFindings && findingsSummaryQuery.isLoading}
        />
        <MetricCard
          label="Open Incidents"
          value={openIncidentsCount}
          hint="Active investigation & remediation"
          icon={AlertOctagon}
          toneClass="text-severity-medium"
          loading={canReadIncidents && incidentsQuery.isLoading}
        />
        <MetricCard
          label="Team Members"
          value={memberCount}
          hint={
            activeOrganization ? `Active role: ${activeRole}` : 'Create or join an organization'
          }
          icon={Users}
          toneClass="text-severity-low"
          loading={canReadMembers && membersQuery.isLoading}
        />
      </section>

      {/* Exposure Principle Banner */}
      <AlertBanner variant="info" title="Exposure Classification Model">
        <p>
          Sensitive data detection does not automatically confirm a breach. Findings progress
          strictly through:{' '}
          <span className="font-mono text-[11px] text-ink-primary">
            {EXPOSURE_CLASSIFICATIONS.join(' → ')}
          </span>
          .
        </p>
      </AlertBanner>

      {/* Infrastructure Telemetry + Remediation Summary */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Platform Dependencies</CardTitle>
              <CardDescription>Live telemetry from GET /api/v1/health</CardDescription>
            </div>
            {health ? (
              <Badge value={health.status} />
            ) : (
              <Badge tone="neutral">{healthQuery.isLoading ? 'Checking' : 'Offline'}</Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
              <span className="flex items-center gap-2 text-ink-secondary">
                <Server className="h-3.5 w-3.5 text-accent-primary" />
                Express API
              </span>
              <Badge value={healthQuery.isError ? 'DOWN' : 'UP'} />
            </div>
            <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
              <span className="flex items-center gap-2 text-ink-secondary">
                <Database className="h-3.5 w-3.5 text-accent-secondary" />
                MongoDB Atlas / DB
              </span>
              <div className="flex items-center gap-2">
                {health?.dependencies?.mongodb?.latencyMs !== undefined ? (
                  <span className="tabular-nums text-[11px] text-ink-muted">
                    {health.dependencies.mongodb.latencyMs} ms
                  </span>
                ) : null}
                <Badge value={mongoStatus} />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-ink-secondary">
                <Activity className="h-3.5 w-3.5 text-accent-primary" />
                Redis Queue Backend
              </span>
              <div className="flex items-center gap-2">
                {health?.dependencies?.redis?.latencyMs !== undefined ? (
                  <span className="tabular-nums text-[11px] text-ink-muted">
                    {health.dependencies.redis.latencyMs} ms
                  </span>
                ) : null}
                <Badge value={redisStatus} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Findings by Severity</CardTitle>
              <CardDescription>Redacted findings grouped by severity</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={severitySeries} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid stroke="#26344B" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#121C30',
                      borderColor: '#26344B',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#4F8CFF" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Findings by Category</CardTitle>
              <CardDescription>Credentials, PII, Financial &amp; Confidential</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categorySeries} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid stroke="#26344B" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#121C30',
                      borderColor: '#26344B',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Remediation Progress & Activity Tables */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink-primary">Recent Scanning Activity</h2>
              <p className="text-xs text-ink-secondary">
                Queued and completed document &amp; repository scans
              </p>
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
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink-primary">Recent Security Events</h2>
              <p className="text-xs text-ink-secondary">
                Remediation progress:{' '}
                <span className="text-ink-primary">
                  {analyticsOverview?.findings?.remediationRatePct ?? 0}% (
                  {analyticsOverview?.findings?.resolved ?? 0} resolved)
                </span>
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
            loading={canReadAnalytics && analyticsOverviewQuery.isLoading}
            emptyIcon={CheckCircle2}
            emptyTitle="No security exposure events"
            emptyDescription="Audit events, scans, finding triage, and incident transitions appear here in real time."
          />
        </div>
      </section>
    </div>
  );
}
