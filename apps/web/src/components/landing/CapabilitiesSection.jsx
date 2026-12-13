import {
  Binary,
  CreditCard,
  EyeOff,
  Fingerprint,
  FileLock2,
  GitBranch,
  KeyRound,
  ScanText,
  UserRound,
} from 'lucide-react';
import { useCallback, useRef } from 'react';
import { useLiquidReveal } from '../animations/liquid/useLiquidReveal.js';

// Every capability below maps to code in apps/worker/src/detection or the GitHub integration.
const CAPABILITIES = [
  {
    icon: KeyRound,
    title: 'Credentials',
    body: 'AWS and Google Cloud keys, private key material, hardcoded secrets and database connection strings.',
    sample: 'AKIA••••MPLE',
  },
  {
    icon: UserRound,
    title: 'Personal data',
    body: 'Email addresses, phone numbers and US Social Security number candidates.',
    sample: '•••-••-6789',
  },
  {
    icon: CreditCard,
    title: 'Financial',
    body: 'Luhn-verified card numbers, Mod-97 verified IBANs and bank routing assignments.',
    sample: '4111 •••• 1111',
  },
  {
    icon: FileLock2,
    title: 'Confidential content',
    body: 'Business classification markers and internal infrastructure endpoint configuration.',
    sample: 'CONFIDENTIAL',
  },
  {
    icon: GitBranch,
    title: 'GitHub repositories',
    body: 'Authorize with OAuth, choose repositories and keep a scan history per repository.',
    sample: 'branch:main',
  },
  {
    icon: ScanText,
    title: 'Document parsing',
    body: 'Dedicated parsers for PDF, DOCX, XLSX, CSV, TXT and JSON, with archive safety checks.',
    sample: '.pdf .docx .xlsx',
  },
  {
    icon: Binary,
    title: 'Placeholder filtering',
    body: 'Template variables, dummy values and low-variety strings are recognised as likely false positives.',
    sample: 'changeme ✕',
  },
  {
    icon: EyeOff,
    title: 'Evidence redaction',
    body: 'Matches are masked before they are stored, so raw credentials are never persisted or displayed.',
    sample: '[REDACTED]',
  },
  {
    icon: Fingerprint,
    title: 'Fingerprinting',
    body: 'Each finding is fingerprinted so repeat detections update one record instead of creating noise.',
    sample: 'fp:9f3a…c21e',
  },
];

/** Paints the hidden layer the liquid lens uncovers: paper, a highlighter bar, the masked match. */
function paintUnderLayer(ctx, origin, section) {
  const w = origin.width;
  const h = origin.height;
  ctx.fillStyle = '#F5E900';
  ctx.fillRect(0, 0, w, h);
  section.querySelectorAll('[data-card]').forEach((el) => {
    const r = el.getBoundingClientRect();
    const x = r.left - origin.left;
    const y = r.top - origin.top;
    ctx.fillStyle = '#F5F5F0';
    ctx.fillRect(x, y, r.width + 1, r.height + 1);
    const sample = el.getAttribute('data-sample') || '';
    const size = Math.max(16, Math.round(r.width * 0.085));
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, r.width, r.height);
    ctx.clip();
    ctx.font = `500 ${size}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(sample).width;
    const cx = x + r.width * 0.08;
    const cy = y + r.height * 0.44;
    ctx.fillStyle = '#F5E900';
    ctx.fillRect(cx - size * 0.25, cy - size * 0.75, tw + size * 0.5, size * 1.5);
    ctx.fillStyle = '#0D0D0D';
    ctx.fillText(sample, cx, cy);
    ctx.font = `500 ${Math.max(9, Math.round(size * 0.42))}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.globalAlpha = 0.55;
    ctx.fillText('MASKED MATCH', cx, cy - size * 1.35);
    ctx.restore();
  });
}

export function CapabilitiesSection() {
  const sectionRef = useRef(null);
  const gridRef = useRef(null);
  const canvasRef = useRef(null);

  const paint = useCallback((ctx, origin) => {
    if (gridRef.current) paintUnderLayer(ctx, origin, gridRef.current);
  }, []);

  useLiquidReveal({ sectionRef, canvasRef, paint });

  return (
    <section
      id="capabilities"
      ref={sectionRef}
      aria-labelledby="capabilities-title"
      className="relative isolate bg-molten-yellow px-[clamp(16px,2.4vw,34px)] pb-[clamp(60px,8vw,120px)] pt-[clamp(20px,4vw,60px)] text-molten-black"
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-0 block h-full w-full"
        aria-hidden="true"
      />
      <div className="relative z-[1] mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] opacity-60">
            03 — Detection capabilities
          </p>
          <h2
            id="capabilities-title"
            className="mt-4 font-display text-[clamp(36px,5.4vw,88px)] font-extrabold leading-[0.92] tracking-[-0.05em]"
          >
            What we look for.
          </h2>
        </div>
        <p className="max-w-sm text-[15px] leading-relaxed text-molten-black/75">
          Move across the grid: the lens shows how each match is stored — masked, never raw.
        </p>
      </div>

      <ul
        ref={gridRef}
        className="relative z-[1] grid border-l-[1.5px] border-t-[1.5px] border-molten-black sm:grid-cols-2 lg:grid-cols-3"
      >
        {CAPABILITIES.map((cap, i) => {
          const Icon = cap.icon;
          return (
            <li
              key={cap.title}
              data-card=""
              data-sample={cap.sample}
              className="relative flex min-h-[260px] flex-col justify-between border-b-[1.5px] border-r-[1.5px] border-molten-black p-6 lg:aspect-[5/4] lg:min-h-0"
            >
              <div className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-molten-black">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] font-medium opacity-60">
                  {String(i + 1).padStart(2, '0')}
                </span>
              </div>
              <div>
                <h3 className="font-display text-[24px] font-extrabold tracking-[-0.03em]">
                  {cap.title}
                </h3>
                <p className="mt-2 max-w-[34ch] text-[14px] leading-relaxed text-molten-black/75">
                  {cap.body}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
