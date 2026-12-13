import { PERMISSIONS } from '@dataleak/shared';
import { Activity, AlertOctagon, CheckCircle2, Clock, Database } from 'lucide-react';
import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertBanner,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  MetricCard,
  PageHeader,
  Select,
  Skeleton,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  AXIS_TICK,
  CATEGORY_COLORS,
  CHART_COLORS,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
  SEVERITY_COLORS,
} from '../utils/chartTheme.js';
import {
  useAnalyticsCategories,
  useAnalyticsOverview,
  useAnalyticsSeverity,
  useAnalyticsTrends,
} from '../hooks/useAnalyticsAndNotifications.js';


export function AnalyticsPage() {
  const { activeOrganization, activeOrganizationId, can } = useAuth();
  const [days, setDays] = useState(14);

  const canReadAnalytics = can(PERMISSIONS.ANALYTICS_READ);
  const overviewQuery = useAnalyticsOverview(activeOrganizationId, canReadAnalytics);
  const trendsQuery = useAnalyticsTrends(activeOrganizationId, days, canReadAnalytics);
  const categoriesQuery = useAnalyticsCategories(activeOrganizationId, canReadAnalytics);
  const severityQuery = useAnalyticsSeverity(activeOrganizationId, canReadAnalytics);

  const overview = overviewQuery.data?.overview;
  const trendSeries = trendsQuery.data?.series ?? [];
  const categorySeries = (categoriesQuery.data?.categories ?? []).map((item) => ({
    label: item.category,
    count: item.count,
    openCount: item.openCount,
    avgRiskScore: item.avgRiskScore,
  }));
  const severitySeries = (severityQuery.data?.severities ?? []).map((item) => ({
    severity: item.severity,
    count: item.count,
    openCount: item.openCount,
  }));
  const topSources = overview?.topSources ?? [];

  const avgRemediationDisplay =
    overview?.averageRemediationHours !== null && overview?.averageRemediationHours !== undefined
      ? `${overview.averageRemediationHours} hrs`
      : '—';

  const topSourceColumns = [
    {
      key: 'sourceName',
      label: 'Data Source',
      render: (row) => <span className="font-medium text-ink-primary">{row.sourceName}</span>,
    },
    {
      key: 'sourceType',
      label: 'Type',
      render: (row) => <Badge tone="info">{row.sourceType}</Badge>,
    },
    {
      key: 'findingsCount',
      label: 'Total Findings',
      cellClassName: 'tabular-nums font-medium text-ink-primary',
      render: (row) => row.findingsCount,
    },
    {
      key: 'criticalCount',
      label: 'Critical',
      cellClassName: 'tabular-nums text-severity-critical',
      render: (row) => row.criticalCount,
    },
    {
      key: 'avgRiskScore',
      label: 'Avg Risk Score',
      cellClassName: 'tabular-nums text-ink-secondary',
      render: (row) => `${row.avgRiskScore}/100`,
    },
  ];

  if (!canReadAnalytics) {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
            { label: 'Analytics' },
          ]}
          title="Security Analytics"
          description="Aggregated exposure trends, scan completion metrics, and remediation velocity."
        />
        <AlertBanner variant="warning" title="Permission restricted">
          Your active role does not grant `analytics:read` access.
        </AlertBanner>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Analytics' },
        ]}
        title="Security Analytics"
        description="Real-time exposure metrics, risk trends, and remediation velocity aggregated from MongoDB."
        actions={
          <Select
            aria-label="Analytics time window"
            value={String(days)}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-8 w-36 text-xs"
          >
            <option value="7">Last 7 days</option>
            <option value="14">Last 14 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </Select>
        }
      />

      {overviewQuery.isError ? (
        <AlertBanner variant="error" title="Unable to load security analytics">
          {overviewQuery.error.message}
        </AlertBanner>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Completed Scans"
          value={overviewQuery.isLoading ? '...' : String(overview?.scans?.completed ?? 0)}
          hint={`${overview?.scans?.total ?? 0} total / ${overview?.scans?.failed ?? 0} failed`}
          icon={Activity}
        />
        <MetricCard
          label="Open Incidents"
          value={overviewQuery.isLoading ? '...' : String(overview?.incidents?.open ?? 0)}
          hint={`${overview?.incidents?.resolved ?? 0} resolved incidents`}
          icon={AlertOctagon}
          toneClass="text-severity-high"
        />
        <MetricCard
          label="Avg Remediation Time"
          value={overviewQuery.isLoading ? '...' : avgRemediationDisplay}
          hint={
            overview?.averageRemediationHours !== null &&
            overview?.averageRemediationHours !== undefined
              ? 'Mean time to resolve findings & incidents'
              : 'No resolved records yet'
          }
          icon={Clock}
          toneClass="text-accent-secondary"
        />
        <MetricCard
          label="Resolution Rate"
          value={
            overviewQuery.isLoading ? '...' : `${overview?.findings?.remediationRatePct ?? 0}%`
          }
          hint={`${overview?.findings?.resolved ?? 0} resolved of ${overview?.findings?.total ?? 0} findings`}
          icon={CheckCircle2}
          toneClass="text-severity-low"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Exposure &amp; Remediation Trends</CardTitle>
              <CardDescription>Detected vs. resolved findings over {days} days</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {trendsQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={trendSeries}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                      cursor={{ fill: CHART_COLORS.cursor, stroke: CHART_COLORS.grid }}
                    />
                    <Area
                      name="Detected"
                      type="monotone"
                      dataKey="findingsDetected"
                      stroke={CHART_COLORS.accent}
                      strokeWidth={2}
                      fill={CHART_COLORS.accent}
                      fillOpacity={0.12}
                    />
                    <Area
                      name="Resolved"
                      type="monotone"
                      dataKey="findingsResolved"
                      stroke={SEVERITY_COLORS.LOW}
                      strokeWidth={2}
                      fill={SEVERITY_COLORS.LOW}
                      fillOpacity={0.08}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Risk Score Trend</CardTitle>
              <CardDescription>
                Daily mean risk score (0–100) of newly detected findings
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {trendsQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={trendSeries}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      allowDecimals={false}
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                      cursor={{ fill: CHART_COLORS.cursor, stroke: CHART_COLORS.grid }}
                    />
                    <Line
                      name="Avg Risk Score"
                      type="monotone"
                      dataKey="avgRiskScore"
                      stroke={CHART_COLORS.accent}
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Severity Distribution</CardTitle>
              <CardDescription>
                Findings grouped by severity (excluding false positives)
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {severityQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={severitySeries}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
                    <XAxis
                      dataKey="severity"
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                      cursor={{ fill: CHART_COLORS.cursor, stroke: CHART_COLORS.grid }}
                    />
                    <Bar name="Total" dataKey="count" radius={[2, 2, 0, 0]} maxBarSize={44}>
                      {severitySeries.map((entry) => (
                        <Cell
                          key={entry.severity}
                          fill={SEVERITY_COLORS[String(entry.severity).toUpperCase()] ?? CHART_COLORS.bone}
                        />
                      ))}
                    </Bar>
                    <Bar
                      name="Open"
                      dataKey="openCount"
                      fill={CHART_COLORS.bone}
                      fillOpacity={0.22}
                      radius={[2, 2, 0, 0]}
                      maxBarSize={44}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Category Breakdown</CardTitle>
              <CardDescription>
                Credentials, PII, Financial, and Confidential findings
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {categoriesQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categorySeries}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                      cursor={{ fill: CHART_COLORS.cursor, stroke: CHART_COLORS.grid }}
                    />
                    <Bar name="Findings" dataKey="count" radius={[2, 2, 0, 0]} maxBarSize={56}>
                      {categorySeries.map((entry) => (
                        <Cell
                          key={entry.label}
                          fill={CATEGORY_COLORS[String(entry.label).toUpperCase()] ?? CHART_COLORS.bone}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="font-display text-base font-bold tracking-[-0.02em] text-ink-primary">
            Top Exposed Sources
          </h2>
          <p className="text-xs text-ink-secondary">
            Data sources ranked by active non-false-positive finding volume
          </p>
        </div>
        <DataTable
          columns={topSourceColumns}
          rows={topSources}
          getRowKey={(row) => row.sourceId ?? row.sourceName}
          loading={overviewQuery.isLoading}
          emptyIcon={Database}
          emptyTitle="No source exposure metrics yet"
          emptyDescription="Upload documents or connect GitHub repositories and run a scan to rank top sources."
        />
      </section>
    </div>
  );
}
