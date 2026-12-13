import {
  Activity,
  BarChart3,
  Clock,
  Database,
  Gauge,
  PieChart,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Reveal } from '../animations/Reveal.jsx';

// Each item corresponds to a live endpoint under /api/v1/analytics or the audit log.
const METRICS = [
  { icon: TrendingUp, title: 'Findings over time', body: 'Detected against resolved, per day, over 7 to 90 days.' },
  { icon: Gauge, title: 'Risk trend', body: 'Mean risk score of newly detected findings, day by day.' },
  { icon: BarChart3, title: 'Severity distribution', body: 'Total and still-open findings at each severity.' },
  { icon: PieChart, title: 'Category breakdown', body: 'Credentials, PII, financial and confidential exposure.' },
  { icon: Database, title: 'Top exposed sources', body: 'Documents and repositories ranked by active findings.' },
  { icon: Clock, title: 'Mean remediation time', body: 'Average time from first detection to resolution.' },
  { icon: Activity, title: 'Scan activity', body: 'Completed, failed, queued and running scans at a glance.' },
  { icon: ShieldCheck, title: 'Role-based access', body: 'Admin, Analyst, Developer and Viewer roles scope every view.' },
];

export function AnalyticsSection() {
  return (
    <section
      aria-labelledby="analytics-title"
      className="border-t border-border-subtle bg-canvas px-[clamp(16px,4vw,64px)] py-[clamp(72px,10vw,150px)] text-ink-primary"
    >
      <div className="mx-auto max-w-[1400px]">
        <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-accent-primary">
              06 — Security analytics
            </p>
            <h2
              id="analytics-title"
              className="mt-5 font-display text-[clamp(36px,5vw,80px)] font-extrabold leading-[0.95] tracking-[-0.045em]"
            >
              Measure exposure.
              <br />
              Prove progress.
            </h2>
          </div>
          <p className="max-w-sm text-[15px] leading-relaxed text-ink-secondary">
            Analytics are computed from your organization’s own scans, findings and incidents — scoped
            to your tenant, never pooled.
          </p>
        </Reveal>

        <ol className="mt-14 grid border-t border-border-strong sm:grid-cols-2 lg:grid-cols-4">
          {METRICS.map((m, i) => {
            const Icon = m.icon;
            return (
              <Reveal
                as="li"
                key={m.title}
                delay={(i % 4) * 70}
                className="group border-b border-border-subtle py-7 pr-6 transition-colors sm:[&:nth-child(odd)]:border-r lg:border-r lg:pl-6 lg:[&:nth-child(4n)]:border-r-0 lg:[&:nth-child(4n+1)]:pl-0"
              >
                <div className="flex items-center justify-between">
                  <Icon
                    className="h-5 w-5 text-ink-secondary transition-colors group-hover:text-accent-primary"
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[11px] text-ink-muted">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                </div>
                <h3 className="mt-6 font-display text-[18px] font-bold tracking-[-0.02em]">{m.title}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink-secondary">{m.body}</p>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
