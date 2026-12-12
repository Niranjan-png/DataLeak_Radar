import { Activity, AlertOctagon, CheckCircle2, Clock } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertBanner,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  MetricCard,
  PageHeader,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';

const EMPTY_TREND_SERIES = [
  { label: 'Day 1', findings: 0, resolved: 0 },
  { label: 'Day 2', findings: 0, resolved: 0 },
  { label: 'Day 3', findings: 0, resolved: 0 },
  { label: 'Day 4', findings: 0, resolved: 0 },
];

const EMPTY_SEVERITY_SERIES = [
  { severity: 'Critical', count: 0 },
  { severity: 'High', count: 0 },
  { severity: 'Medium', count: 0 },
  { severity: 'Low', count: 0 },
];

export function AnalyticsPage() {
  const { activeOrganization } = useAuth();

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: activeOrganization?.organizationName ?? 'Workspace', to: '/overview' },
          { label: 'Analytics' },
        ]}
        title="Security Analytics"
        description="Aggregated exposure trends, scan completion metrics, and remediation velocity computed from MongoDB."
      />

      <AlertBanner variant="info" title="Live Database Aggregation Boundary">
        Dashboard statistics are never hardcoded. All analytics series remain at zero baseline until
        MongoDB aggregation pipelines (`/api/v1/analytics/*`) and scan records are enabled in Phase
        7.
      </AlertBanner>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Completed Scans" value="0" hint="0 total / 0 failed" icon={Activity} />
        <MetricCard
          label="Open Incidents"
          value="0"
          hint="0 resolved incidents"
          icon={AlertOctagon}
          toneClass="text-severity-high"
        />
        <MetricCard
          label="Avg Remediation Time"
          value="—"
          hint="Insufficient resolved data"
          icon={Clock}
          toneClass="text-accent-secondary"
        />
        <MetricCard
          label="Resolution Rate"
          value="0%"
          hint="Across all findings"
          icon={CheckCircle2}
          toneClass="text-severity-low"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Exposure &amp; Remediation Trends</CardTitle>
              <CardDescription>Detected vs. resolved findings over time</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={EMPTY_TREND_SERIES}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid stroke="#26344B" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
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
                  <Area
                    type="monotone"
                    dataKey="findings"
                    stroke="#4F8CFF"
                    fill="#4F8CFF"
                    fillOpacity={0.15}
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    stroke="#22C55E"
                    fill="#22C55E"
                    fillOpacity={0.12}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Severity Distribution</CardTitle>
              <CardDescription>Active findings grouped by severity level</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={EMPTY_SEVERITY_SERIES}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid stroke="#26344B" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="severity"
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
    </div>
  );
}
