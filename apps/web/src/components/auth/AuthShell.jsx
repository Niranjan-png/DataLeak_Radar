import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { hangingDrop } from '../animations/liquid/ambients.js';
import { useInkTrail } from '../animations/liquid/useInkTrail.js';
import { Wordmark } from '../brand/RadarMark.jsx';
import { RadarScope } from '../landing/RadarScope.jsx';

const PANEL_POINTS = ['Masked evidence', 'Explainable risk', 'Full audit trail'];

/** Yellow liquid panel: two lines of display type that the ink turns to chrome. */
function InkPanel({ lines }) {
  const panelRef = useRef(null);
  const canvasRef = useRef(null);
  const lineOneRef = useRef(null);
  const lineTwoRef = useRef(null);

  useInkTrail({
    containerRef: panelRef,
    canvasRef,
    maskRefs: [lineOneRef, lineTwoRef],
    ink: '#0D0D0D',
    radius: 24,
    ambient: (t, ctx) => hangingDrop(t, ctx, { at: 0.5 }),
  });

  return (
    <aside
      ref={panelRef}
      className="on-yellow relative isolate hidden overflow-hidden bg-molten-yellow text-molten-black lg:flex lg:flex-col lg:justify-between"
      aria-hidden="true"
    >
      <div className="relative z-[1] flex flex-1 flex-col justify-center px-[clamp(28px,4vw,64px)]">
        <p className="mb-6 font-mono text-[10px] font-medium uppercase tracking-[0.18em] opacity-60">
          DataLeak Radar
        </p>
        <span
          ref={lineOneRef}
          className="block whitespace-nowrap font-display text-[clamp(56px,7.6vw,132px)] font-extrabold uppercase leading-[0.9] tracking-[-0.055em]"
        >
          {lines[0]}
        </span>
        <span
          ref={lineTwoRef}
          className="block whitespace-nowrap font-display text-[clamp(56px,7.6vw,132px)] font-extrabold uppercase leading-[0.9] tracking-[-0.055em]"
        >
          {lines[1]}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-[2] block h-full w-full"
      />
      <RadarScope className="absolute bottom-[14%] right-[8%] z-[3] w-[clamp(120px,12vw,190px)]" />
      <ul className="relative z-[3] flex flex-wrap gap-x-6 gap-y-2 border-t-[1.5px] border-molten-black px-[clamp(28px,4vw,64px)] py-5 font-mono text-[10px] font-medium uppercase tracking-[0.16em]">
        {PANEL_POINTS.map((p) => (
          <li key={p} className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rotate-45 bg-molten-black" />
            {p}
          </li>
        ))}
      </ul>
    </aside>
  );
}

/**
 * Split authentication layout: the form on ink-black, the liquid panel on hot yellow.
 * On small screens the panel collapses to a yellow top bar so the form comes first.
 */
export function AuthShell({ panelLines, kicker, title, description, children, footer }) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex min-h-screen flex-col">
        <div className="on-yellow flex items-center justify-between bg-molten-yellow px-5 py-4 text-molten-black lg:bg-transparent lg:px-[clamp(28px,4vw,64px)] lg:py-7 lg:text-ink-primary">
          <Link to="/" className="rounded-sm" aria-label="DataLeak Radar home">
            <Wordmark markClassName="h-6 w-6 lg:text-accent-primary" />
          </Link>
          <Link
            to="/"
            className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-70 transition-opacity hover:opacity-100"
          >
            ← Back to site
          </Link>
        </div>

        <main className="flex flex-1 items-center px-5 py-10 sm:px-8 lg:px-[clamp(28px,4vw,64px)]">
          <div className="mx-auto w-full max-w-[400px] animate-rise-in">
            {kicker ? (
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-accent-primary">
                {kicker}
              </p>
            ) : null}
            <h1 className="mt-4 font-display text-[34px] font-extrabold leading-[1.02] tracking-[-0.035em] text-ink-primary sm:text-[40px]">
              {title}
            </h1>
            {description ? (
              <p className="mt-3 text-[14px] leading-relaxed text-ink-secondary">{description}</p>
            ) : null}
            <div className="mt-8">{children}</div>
            {footer ? (
              <div className="mt-8 border-t border-border-subtle pt-5 text-[13px] text-ink-secondary">
                {footer}
              </div>
            ) : null}
          </div>
        </main>

        <p className="px-5 pb-6 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted sm:px-8 lg:px-[clamp(28px,4vw,64px)]">
          Sessions use httpOnly refresh cookies with CSRF protection.
        </p>
      </div>

      <InkPanel lines={panelLines} />
    </div>
  );
}
