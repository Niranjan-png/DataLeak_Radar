import {
  BellRing,
  History,
  Link2,
  NotebookPen,
  ScrollText,
  UserCheck,
} from 'lucide-react';
import { Reveal } from '../animations/Reveal.jsx';

const FINDING_FLOW = ['Open', 'In progress', 'Resolved'];
const FINDING_EXITS = ['False positive', 'Accepted risk'];
const INCIDENT_FLOW = ['Open', 'Investigating', 'Remediation', 'Resolved', 'Closed'];

const FEATURES = [
  { icon: UserCheck, title: 'Assignment', body: 'Route findings and incidents to the analyst who owns them.' },
  { icon: Link2, title: 'Linked findings', body: 'Group related findings under one incident for a single response.' },
  { icon: NotebookPen, title: 'Investigation & remediation notes', body: 'Record what was found and what was done, in context.' },
  { icon: History, title: 'Incident timeline', body: 'Every status change and note in order, for the post-mortem.' },
  { icon: BellRing, title: 'Real-time notifications', body: 'Live alerts over Socket.IO when critical findings land.' },
  { icon: ScrollText, title: 'Audit trail', body: 'Actor, action, resource and outcome for every change.' },
];

function Track({ label, steps, exits }) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">{label}</p>
      <ol className="mt-4 flex flex-wrap items-center gap-y-3">
        {steps.map((step, i) => (
          <li key={step} className="flex items-center">
            <span
              className={
                i === 0
                  ? 'rounded-sm bg-accent-primary px-3 py-2 text-[13px] font-semibold text-accent-ink'
                  : 'rounded-sm border border-border-strong bg-surface px-3 py-2 text-[13px] font-medium text-ink-primary'
              }
            >
              {step}
            </span>
            {i < steps.length - 1 ? (
              <span className="mx-1.5 h-px w-6 bg-border-strong sm:w-10" aria-hidden="true" />
            ) : null}
          </li>
        ))}
      </ol>
      {exits ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-ink-muted">
          or close as
          {exits.map((e) => (
            <span key={e} className="rounded-sm border border-dashed border-border-strong px-2 py-1 text-ink-secondary">
              {e}
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}

export function LifecycleSection() {
  return (
    <section
      id="lifecycle"
      aria-labelledby="lifecycle-title"
      className="border-t border-border-subtle bg-canvas px-[clamp(16px,4vw,64px)] py-[clamp(72px,10vw,150px)] text-ink-primary"
    >
      <div className="mx-auto max-w-[1400px]">
        <Reveal className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-accent-primary">
              05 — Findings &amp; incident management
            </p>
            <h2
              id="lifecycle-title"
              className="mt-5 font-display text-[clamp(36px,5vw,80px)] font-extrabold leading-[0.95] tracking-[-0.045em]"
            >
              From detection to closure, on the record.
            </h2>
          </div>
          <div className="space-y-10 lg:pt-4">
            <Track label="Finding lifecycle" steps={FINDING_FLOW} exits={FINDING_EXITS} />
            <Track label="Incident lifecycle" steps={INCIDENT_FLOW} />
          </div>
        </Reveal>

        <ul className="mt-16 grid gap-px overflow-hidden rounded-md border border-border-subtle bg-border-subtle sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => {
            const Icon = f.icon;
            return (
              <Reveal as="li" key={f.title} delay={i * 60} className="bg-canvas p-6">
                <Icon className="h-5 w-5 text-accent-primary" aria-hidden="true" />
                <h3 className="mt-5 font-display text-[18px] font-bold tracking-[-0.02em]">{f.title}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink-secondary">{f.body}</p>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
