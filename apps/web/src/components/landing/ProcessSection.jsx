import { useRef } from 'react';
import { clamp01, easeOut3 } from '../animations/liquid/renderer.js';
import { useScrollFrame } from '../animations/useScrollFrame.js';

const MANIFESTO = [
  'Connect a document',
  'or a repository. We parse it,',
  'hunt what leaks, mask the evidence',
  'and score every risk.',
];

const STEPS = [
  {
    n: '01',
    title: 'Connect',
    body: 'Upload PDF, DOCX, XLSX, CSV, TXT and JSON files, or authorize GitHub and select repositories.',
  },
  {
    n: '02',
    title: 'Parse',
    body: 'Format-specific parsers extract text. Office archives are checked for malformed or oversized contents first.',
  },
  {
    n: '03',
    title: 'Detect',
    body: 'Credential, personal, financial and confidential-content detectors run with checksum validation and placeholder filtering.',
  },
  {
    n: '04',
    title: 'Score',
    body: 'Every finding receives an explainable 0–100 risk score and an exposure classification — never an automatic breach verdict.',
  },
  {
    n: '05',
    title: 'Respond',
    body: 'Analysts triage findings, open incidents, assign owners and record investigation and remediation notes.',
  },
];

export function ProcessSection() {
  const sectionRef = useRef(null);
  const edgeRef = useRef(null);

  // The yellow edge bulges up over the dark panel, flattening as the section arrives;
  // manifesto lines rise into place one after another.
  useScrollFrame(sectionRef, ({ rect, vh, still }) => {
    const k = still ? 1 : clamp01((vh - rect.top) / (vh * 0.9));
    const bulge = (1 - k) * 100;
    edgeRef.current?.setAttribute(
      'd',
      `M0,${bulge.toFixed(1)} C25,${(bulge * 0.15).toFixed(1)} 75,${(bulge * 0.15).toFixed(1)} 100,${bulge.toFixed(1)} L100,101 L0,101 Z`,
    );
    const lines = sectionRef.current?.querySelectorAll('[data-line]') ?? [];
    lines.forEach((el, i) => {
      const p = still
        ? 1
        : easeOut3(clamp01((vh * 0.92 - el.getBoundingClientRect().top) / (vh * 0.25) - i * 0.05));
      el.style.transform = `translateY(${((1 - p) * 105).toFixed(1)}%)`;
    });
  });

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      aria-labelledby="process-title"
      className="relative z-[2] -mt-[14svh] px-[clamp(16px,2.4vw,34px)] pb-[clamp(56px,8vw,120px)] pt-[calc(14svh+clamp(40px,7vw,110px))] text-molten-black"
    >
      <svg
        className="absolute left-0 top-0 block h-[14svh] w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path ref={edgeRef} d="M0,100 C25,15 75,15 100,100 L100,101 L0,101 Z" fill="#F5E900" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 top-[14svh] -z-[1] bg-molten-yellow" aria-hidden="true" />

      <p className="mb-5 font-mono text-[10px] font-medium uppercase tracking-[0.18em] opacity-60">
        02 — How scanning works
      </p>
      <h2
        id="process-title"
        className="font-display text-[clamp(28px,4.4vw,72px)] font-medium uppercase leading-[0.98] tracking-[-0.035em]"
      >
        {MANIFESTO.map((line, i) => (
          <span key={line} className="block overflow-hidden pb-[0.04em]">
            <span data-line="" className={`block will-change-transform ${i === 0 ? 'md:pl-[38%]' : ''}`}>
              {line}
            </span>
          </span>
        ))}
      </h2>

      <ol className="mt-[clamp(48px,7vw,110px)] grid border-t-[1.5px] border-molten-black sm:grid-cols-2 lg:grid-cols-5">
        {STEPS.map((step) => (
          <li
            key={step.n}
            className="border-b border-molten-black/20 py-6 pr-6 lg:border-b-0 lg:border-r lg:pl-5 lg:first:pl-0 lg:last:border-r-0"
          >
            <span className="font-mono text-[11px] font-medium tracking-[0.1em] opacity-60">
              {step.n}
            </span>
            <h3 className="mt-3 font-display text-[22px] font-extrabold tracking-[-0.03em]">
              {step.title}
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-molten-black/75">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
