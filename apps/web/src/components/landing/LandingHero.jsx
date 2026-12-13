import { ArrowDown, ArrowRight } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { hangingDrop } from '../animations/liquid/ambients.js';
import { useInkTrail } from '../animations/liquid/useInkTrail.js';
import { LandingNav } from './LandingNav.jsx';
import { RadarScope } from './RadarScope.jsx';

export function LandingHero({ isAuthenticated }) {
  const heroRef = useRef(null);
  const canvasRef = useRef(null);
  const nameRef = useRef(null);
  const monoRef = useRef(null);

  useInkTrail({
    containerRef: heroRef,
    canvasRef,
    maskRefs: [nameRef, monoRef],
    ink: '#0D0D0D',
    radius: 26,
    ambient: hangingDrop,
  });

  return (
    <header
      ref={heroRef}
      className="relative isolate h-[100svh] min-h-[660px] overflow-hidden bg-molten-yellow text-molten-black"
    >
      <LandingNav isAuthenticated={isAuthenticated} />

      {/* The wordmark. The ink canvas sits above it; where they meet, letters turn to chrome. */}
      <div
        className="absolute inset-x-[clamp(16px,2.4vw,34px)] top-[15%] z-[1] sm:top-[17%]"
        aria-hidden="true"
      >
        <div className="flex flex-wrap items-baseline gap-x-[0.08em] whitespace-nowrap leading-[0.86]">
          <span
            ref={nameRef}
            className="font-display text-[clamp(64px,15vw,250px)] font-extrabold tracking-tightest"
          >
            DataLeak
          </span>
          <span className="relative inline-flex items-baseline">
            <span
              ref={monoRef}
              className="type-in font-mono text-[clamp(40px,8.6vw,146px)] font-medium tracking-[-0.06em]"
            >
              radar
            </span>
            <span className="caret-blink ml-[0.06em] inline-block h-[0.62em] w-[0.34em] translate-y-[0.06em] bg-molten-black text-[clamp(40px,8.6vw,146px)]" />
          </span>
        </div>
        <p className="mt-4 font-mono text-[10px] font-medium uppercase tracking-[0.18em] opacity-70 sm:mt-6">
          Unified sensitive data exposure detection &amp; monitoring
        </p>
      </div>

      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-[2] block h-full w-full"
        aria-hidden="true"
      />

      <RadarScope className="absolute right-[6%] top-[47%] z-[3] hidden w-[clamp(150px,17vw,270px)] md:block" />

      {/* Headline and actions sit above the ink so they are always legible. */}
      <div className="absolute inset-x-[clamp(16px,2.4vw,34px)] bottom-[clamp(28px,7vh,72px)] z-[3] grid gap-8 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:items-end">
        <h1 className="font-display text-[clamp(32px,4.6vw,76px)] font-extrabold uppercase leading-[1.02] tracking-[-0.03em] sm:leading-[0.94] [word-spacing:0.06em]">
          Your sensitive data.
          <br />
          Under your radar? <span className="bg-molten-black px-[0.12em] text-molten-yellow">Never.</span>
        </h1>
        <div className="max-w-md md:justify-self-end">
          <p className="text-[15px] leading-relaxed text-molten-black/80">
            Discover exposed credentials, sensitive information and potential security risks across
            your documents and software repositories.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link
              to={isAuthenticated ? '/overview' : '/register'}
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-molten-black pl-6 pr-5 text-sm font-semibold text-molten-yellow transition-colors hover:bg-black"
            >
              {isAuthenticated ? 'Open console' : 'Get Started'}
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <a
              href="#platform"
              className="inline-flex h-12 items-center gap-2 rounded-full border-[1.5px] border-molten-black px-6 text-sm font-semibold transition-colors hover:bg-molten-black hover:text-molten-yellow"
            >
              Explore Platform
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
