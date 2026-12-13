import { FileText, GitBranch } from 'lucide-react';
import { useRef } from 'react';
import { clamp01, easeInOut3 } from '../animations/liquid/renderer.js';
import { useScrollFrame } from '../animations/useScrollFrame.js';
import { Badge } from '../ui/Badge.jsx';

// Illustrative only: detector names are the product's real rules; values are masked the way
// the redactor masks them. These are not customer data or statistics.
const EXAMPLE_DETECTIONS = [
  {
    severity: 'CRITICAL',
    rule: 'AWS Access Key ID',
    location: 'deploy/.env.production:12',
    masked: 'AKIA••••••••MPLE',
    source: 'repo',
  },
  {
    severity: 'HIGH',
    rule: 'Database Connection String With Credentials',
    location: 'config/database.json:4',
    masked: 'postgres://app:[REDACTED]@db',
    source: 'repo',
  },
  {
    severity: 'HIGH',
    rule: 'Payment Card Number (Luhn-Verified)',
    location: 'exports/billing.xlsx · B14',
    masked: '4111 •••• •••• 1111',
    source: 'doc',
  },
  {
    severity: 'MEDIUM',
    rule: 'US Social Security Number Candidate',
    location: 'hr/onboarding.docx · p.2',
    masked: '•••-••-6789',
    source: 'doc',
  },
  {
    severity: 'LOW',
    rule: 'Email Address Exposure',
    location: 'support/tickets.csv:88',
    masked: 'j***@example.com',
    source: 'doc',
  },
];

function ExposureStream() {
  return (
    <div className="w-full overflow-hidden rounded-md border border-border-strong bg-[#0b0b0b] font-sans text-ink-primary shadow-[0_40px_80px_rgba(0,0,0,0.5)]">
      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping-soft rounded-full bg-accent-primary" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-primary" />
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-secondary">
            Exposure stream
          </span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
          Illustrative example
        </span>
      </div>
      <ul className="divide-y divide-border-subtle">
        {EXAMPLE_DETECTIONS.map((d) => {
          const Icon = d.source === 'repo' ? GitBranch : FileText;
          return (
            <li
              key={d.rule}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 px-4 py-3 sm:grid-cols-[92px_minmax(0,1fr)_auto] sm:items-center"
            >
              <Badge value={d.severity} />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium">{d.rule}</p>
                <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[11px] text-ink-muted">
                  <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {d.location}
                </p>
              </div>
              <code className="col-span-2 truncate rounded-sm bg-accent-primary/10 px-2 py-1 font-mono text-[11px] text-accent-primary sm:col-span-1 sm:max-w-[220px]">
                {d.masked}
              </code>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PlatformSection() {
  const sectionRef = useRef(null);
  const cardRef = useRef(null);
  const contentRef = useRef(null);

  // The panel grows from an inset card to full bleed as the section scrolls past.
  useScrollFrame(sectionRef, ({ rect, vh, still }) => {
    const k = still ? 1 : easeInOut3(clamp01(-rect.top / (vh * 0.7)));
    const ix = (1 - k) * 12;
    const iy = (1 - k) * 30;
    if (cardRef.current) {
      cardRef.current.style.clipPath = `inset(${iy.toFixed(2)}% ${ix.toFixed(2)}% 0% ${ix.toFixed(2)}%)`;
    }
    if (contentRef.current) {
      const c = still ? 1 : clamp01((k - 0.25) / 0.5);
      contentRef.current.style.opacity = c.toFixed(3);
      contentRef.current.style.transform = `translateY(${((1 - c) * 24).toFixed(1)}px)`;
    }
  });

  return (
    <section
      id="platform"
      ref={sectionRef}
      aria-labelledby="platform-title"
      className="relative h-[200svh] bg-molten-yellow"
    >
      <div className="sticky top-0 flex h-[100svh] items-center justify-center overflow-hidden">
        <div
          ref={cardRef}
          className="on-dark relative h-full w-full overflow-hidden bg-molten-black text-ink-primary [clip-path:inset(30%_12%_0%_12%)]"
        >
          {/* Faint radar rings behind the content. */}
          <div
            className="pointer-events-none absolute -right-[20vmax] -top-[20vmax] h-[70vmax] w-[70vmax] rounded-full border border-white/[0.04] [box-shadow:inset_0_0_0_8vmax_rgba(255,255,255,0.012)]"
            aria-hidden="true"
          />
          <div
            ref={contentRef}
            className="relative mx-auto grid h-full max-w-[1400px] items-center gap-10 px-[clamp(16px,4vw,64px)] py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
          >
            <div>
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-accent-primary">
                01 — Platform overview
              </p>
              <h2
                id="platform-title"
                className="mt-5 font-display text-[clamp(36px,5vw,80px)] font-extrabold leading-[0.95] tracking-[-0.045em]"
              >
                One console for every exposure.
              </h2>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink-secondary">
                Documents and repositories go in. Redacted, risk-scored findings come out, ready for
                triage, incident response and audit. Raw secrets are never stored or shown.
              </p>
              <dl className="mt-8 grid max-w-md grid-cols-2 gap-px overflow-hidden rounded-md border border-border-subtle bg-border-subtle text-[12px]">
                {[
                  ['Sources', 'Documents & GitHub'],
                  ['Evidence', 'Masked at detection'],
                  ['Scoring', 'Explainable, 0–100'],
                  ['Response', 'Findings → Incidents'],
                ].map(([k, v]) => (
                  <div key={k} className="bg-molten-black px-4 py-3">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                      {k}
                    </dt>
                    <dd className="mt-1 font-medium text-ink-primary">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <ExposureStream />
          </div>
        </div>
      </div>
    </section>
  );
}
