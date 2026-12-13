import { ArrowRight } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { driftingPool } from '../animations/liquid/ambients.js';
import { useInkTrail } from '../animations/liquid/useInkTrail.js';
import { Wordmark } from '../brand/RadarMark.jsx';

export function FinaleFooter({ isAuthenticated }) {
  const footRef = useRef(null);
  const canvasRef = useRef(null);
  const signRef = useRef(null);

  useInkTrail({
    containerRef: footRef,
    canvasRef,
    maskRefs: [signRef],
    ink: '#F5E900',
    radius: 30,
    ambient: driftingPool,
  });

  return (
    <footer
      ref={footRef}
      aria-labelledby="finale-title"
      className="on-dark relative isolate flex min-h-[clamp(520px,86svh,860px)] flex-col justify-between overflow-hidden bg-molten-black px-[clamp(16px,2.4vw,34px)] pb-[clamp(20px,3vw,40px)] pt-[clamp(72px,10vw,140px)] text-accent-primary"
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-[1] block h-full w-full"
        aria-hidden="true"
      />

      <div className="relative z-[2] mx-auto w-full max-w-[1400px]">
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-ink-muted">
          07 — Start monitoring
        </p>
        <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-secondary">
          Create a workspace, invite your team, upload a document or connect a repository. Your
          first scan takes minutes.
        </p>
        <div className="mt-8 flex flex-wrap gap-2.5">
          <Link
            to={isAuthenticated ? '/overview' : '/register'}
            className="group inline-flex h-12 items-center gap-2 rounded-full bg-accent-primary pl-6 pr-5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover"
          >
            {isAuthenticated ? 'Open console' : 'Get Started'}
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          {!isAuthenticated ? (
            <Link
              to="/login"
              className="inline-flex h-12 items-center rounded-full border-[1.5px] border-accent-primary/60 px-6 text-sm font-semibold text-accent-primary transition-colors hover:border-accent-primary hover:bg-accent-primary/10"
            >
              Sign in
            </Link>
          ) : null}
        </div>
      </div>

      {/* The big sign-off is the ink mask: yellow ink passing over it turns the letters chrome. */}
      <h2 id="finale-title" className="relative z-0 my-12 flex justify-center">
        <span
          ref={signRef}
          className="whitespace-nowrap font-display text-[clamp(52px,12vw,210px)] font-extrabold uppercase leading-[0.85] tracking-[-0.05em]"
        >
          Find it first.
        </span>
      </h2>

      <div className="relative z-[2] grid items-center gap-4 border-t border-white/10 pt-5 text-[11px] font-semibold uppercase tracking-[0.12em] md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <span className="text-accent-primary">
          <Wordmark markClassName="h-5 w-5" />
        </span>
        <span className="text-ink-muted">Sensitive data exposure detection &amp; monitoring</span>
        <span className="flex gap-5 text-ink-secondary md:justify-self-end">
          {isAuthenticated ? (
            <Link to="/overview" className="hover:text-accent-primary">
              Console
            </Link>
          ) : (
            <>
              <Link to="/login" className="hover:text-accent-primary">
                Sign in
              </Link>
              <Link to="/register" className="hover:text-accent-primary">
                Create account
              </Link>
            </>
          )}
          <span className="text-ink-muted">© {new Date().getFullYear()}</span>
        </span>
      </div>
    </footer>
  );
}
