import { ArrowRight } from 'lucide-react';
import { Reveal } from '../animations/Reveal.jsx';

// The real model from apps/worker/src/risk/scorer.js — maximum points per factor sum to 100.
const FACTORS = [
  {
    label: 'Severity weight',
    max: 40,
    color: 'bg-accent-primary',
    detail: 'Critical 40 · High 30 · Medium 20 · Low 10',
  },
  {
    label: 'Detection confidence',
    max: 25,
    color: 'bg-ink-primary',
    detail: 'Proportional to the detector’s confidence in the match',
  },
  {
    label: 'Exposure context',
    max: 20,
    color: 'bg-ink-secondary',
    detail: 'Raised for repositories and production or live indicators; lowered for staging',
  },
  {
    label: 'Category impact',
    max: 15,
    color: 'bg-[#5C5C5C]',
    detail: 'Credentials 15 · Financial 14 · PII 11 · Confidential 8',
  },
];

const LADDER = ['Detected', 'Potentially exposed', 'Verified exposure', 'Confirmed incident'];

export function RiskSection() {
  return (
    <section
      aria-labelledby="risk-title"
      className="bg-canvas px-[clamp(16px,4vw,64px)] py-[clamp(72px,10vw,150px)] text-ink-primary"
    >
      <div className="mx-auto grid max-w-[1400px] gap-14 lg:grid-cols-2 lg:gap-20">
        <Reveal>
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-accent-primary">
            04 — Risk intelligence
          </p>
          <h2
            id="risk-title"
            className="mt-5 font-display text-[clamp(36px,5vw,80px)] font-extrabold leading-[0.95] tracking-[-0.045em]"
          >
            A score you can explain.
          </h2>
          <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-ink-secondary">
            Every finding gets a 0–100 risk score from four weighted signals and a written rationale.
            Triage starts from evidence, and severity, confidence and risk stay independent values.
          </p>

          <div className="mt-10">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              Exposure classification
            </p>
            <ol className="mt-4 flex flex-wrap items-center gap-2">
              {LADDER.map((step, i) => (
                <li key={step} className="flex items-center gap-2">
                  <span
                    className={
                      i === 0
                        ? 'rounded-full bg-accent-primary px-3 py-1.5 text-[12px] font-semibold text-accent-ink'
                        : 'rounded-full border border-border-strong px-3 py-1.5 text-[12px] font-medium text-ink-secondary'
                    }
                  >
                    {step}
                  </span>
                  {i < LADDER.length - 1 ? (
                    <ArrowRight className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                  ) : null}
                </li>
              ))}
            </ol>
            <p className="mt-4 max-w-lg text-[13px] leading-relaxed text-ink-muted">
              Detection never equals a breach. Findings move up the ladder only on evidence.
            </p>
          </div>
        </Reveal>

        <Reveal delay={120} className="self-center">
          <div className="rounded-md border border-border-subtle bg-surface p-6 sm:p-8">
            <div className="flex items-baseline justify-between">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
                Score composition
              </p>
              <p className="font-display text-[44px] font-extrabold leading-none tracking-[-0.05em]">
                100
                <span className="ml-1 text-base font-medium tracking-normal text-ink-muted">pts</span>
              </p>
            </div>
            <div
              className="mt-6 flex h-3 w-full overflow-hidden rounded-sm"
              role="img"
              aria-label="Risk score composition: severity 40, confidence 25, exposure context 20, category impact 15 points"
            >
              {FACTORS.map((f) => (
                <span key={f.label} className={f.color} style={{ width: `${f.max}%` }} />
              ))}
            </div>
            <ul className="mt-6 divide-y divide-border-subtle">
              {FACTORS.map((f) => (
                <li key={f.label} className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 py-3.5">
                  <span className={`mt-1.5 h-2.5 w-2.5 rounded-sm ${f.color}`} aria-hidden="true" />
                  <div>
                    <p className="text-[14px] font-medium">{f.label}</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-ink-muted">{f.detail}</p>
                  </div>
                  <span className="font-mono text-[13px] tabular-nums text-ink-secondary">
                    ≤ {f.max}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
