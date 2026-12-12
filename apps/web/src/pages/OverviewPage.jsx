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
import { useOrganizationMembers } from '../hooks/useOrganizations.js';
import { useSystemHealth } from '../hooks/useSystemHealth.js';

const EMPTY_SEVERITY_SERIES = [
  { name: 'Critical', count: 0 },
  { name: 'High', count: 0 },
  { name: 'Medium', count: 0 },
  { name: 'Low', count: 0 },
];

const EMPTY_CATEGORY_SERIES = [
  { name: 'Credentials', count: 0 },
  { name: 'PII', count: 0 },
  { name: 'Financial', count: 0 },
  { name: 'Confidential', count: 0 },
];

export function OverviewPage() {
  const { activeOrganization, activeOrganizationId, activeRole, can } = useAuth();
  const healthQuery = useSystemHealth();
  const canReadMembers = can(PERMISSIONS.ORG_MEMBERS_READ);
  const membersQuery = useOrganizationMembers(activeOrganizationId, canReadMembers);

  const memberCount = canReadMembers
    ? (membersQuery.data?.members?.length ?? '—')
    : activeOrganization
      ? 1
      : 0;

  const health = healthQuery.data;
  const mongoStatus = health?.dependencies?.mongodb?.status ?? 'unknown';
  const redisStatus = health?.dependencies?.redis?.status ?? 'unknown';

  const recentScanColumns = [
    { key: 'id', label: 'Scan ID' },
    { key: 'source', label: 'Data Source' },
    { key: 'status', label: 'Status' },
    { key: 'findings', label: 'Findings' },
    { key: 'timestamp', label: 'Started' },
  ];

  const recentEventColumns = [
    { key: 'time', label: 'Timestamp' },
    { key: 'event', label: 'Security Event' },
    { key: 'classification', label: 'Classification' },
    { key: 'severity', label: 'Severity' },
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
          value="0"
          hint="Activates in Phase 3"
          icon={ScanSearch}
          toneClass="text-accent-primary"
        />
        <MetricCard
          label="Total Findings"
          value="0"
          hint="Activates in Phase 4"
          icon={ShieldAlert}
          toneClass="text-accent-secondary"
        />
        <MetricCard
          label="Critical Findings"
          value="0"
          hint="No scans executed yet"
          icon={AlertOctagon}
          toneClass="text-severity-critical"
        />
        <MetricCard
          label="High-Risk Findings"
          value="0"
          hint="No scans executed yet"
          icon={ShieldAlert}
          toneClass="text-severity-high"
        />
        <MetricCard
          label="Open Incidents"
          value="0"
          hint="Activates in Phase 5"
          icon={AlertOctagon}
          toneClass="text-severity-medium"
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
              <CardDescription>Zero baseline until detection engine runs</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={EMPTY_SEVERITY_SERIES}
                  margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                >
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
                    domain={[0, 4]}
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
                <BarChart
                  data={EMPTY_CATEGORY_SERIES}
                  margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                >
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
                    domain={[0, 4]}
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
            rows={[]}
            emptyIcon={ScanSearch}
            emptyTitle="No scan jobs recorded"
            emptyDescription="Document ingestion and BullMQ scan orchestration activate in Phase 3."
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink-primary">Recent Security Events</h2>
              <p className="text-xs text-ink-secondary">
                Remediation progress: <span className="text-ink-primary">0% (0 resolved)</span>
              </p>
            </div>
            <Link
              to="/findings"
              className="text-xs font-medium text-accent-primary hover:underline"
            >
              Explore Findings
            </Link>
          </div>
          <DataTable
            columns={recentEventColumns}
            rows={[]}
            emptyIcon={CheckCircle2}
            emptyTitle="No security exposure events"
            emptyDescription="Risk-scored exposure findings and incident events will stream here once scanning begins."
          />
        </div>
      </section>
    </div>
  );
}
