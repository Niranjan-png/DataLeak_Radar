import { cn } from '../../utils/cn.js';

/**
 * The hero "gadget": an ink-black radar scope with a rotating sweep and a few contacts.
 * Pure SVG + CSS. The sweep and float stop under prefers-reduced-motion.
 */
export function RadarScope({ className }) {
  return (
    <div className={cn('pointer-events-none select-none', className)} aria-hidden="true">
      <div className="animate-[scope-float_6s_ease-in-out_infinite]">
        <svg viewBox="0 0 200 200" className="h-auto w-full drop-shadow-[0_30px_40px_rgba(0,0,0,0.28)]">
          <defs>
            <radialGradient id="scope-face" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#1a1a1a" />
              <stop offset="100%" stopColor="#050505" />
            </radialGradient>
            <linearGradient id="scope-sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#F5E900" stopOpacity="0" />
              <stop offset="100%" stopColor="#F5E900" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <circle cx="100" cy="100" r="96" fill="url(#scope-face)" />
          <circle cx="100" cy="100" r="96" fill="none" stroke="#F5E900" strokeWidth="2.5" />
          {[72, 50, 28].map((r) => (
            <circle
              key={r}
              cx="100"
              cy="100"
              r={r}
              fill="none"
              stroke="#F5E900"
              strokeOpacity="0.28"
              strokeWidth="1"
            />
          ))}
          <line x1="4" y1="100" x2="196" y2="100" stroke="#F5E900" strokeOpacity="0.18" />
          <line x1="100" y1="4" x2="100" y2="196" stroke="#F5E900" strokeOpacity="0.18" />
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            const r1 = i % 6 === 0 ? 84 : 89;
            return (
              <line
                key={i}
                x1={100 + Math.cos(a) * r1}
                y1={100 + Math.sin(a) * r1}
                x2={100 + Math.cos(a) * 93}
                y2={100 + Math.sin(a) * 93}
                stroke="#F5E900"
                strokeOpacity="0.5"
                strokeWidth="1.2"
              />
            );
          })}
          <g className="origin-center animate-radar-sweep [transform-box:view-box]">
            <path d="M100 100 L100 4 A96 96 0 0 1 183 52 Z" fill="url(#scope-sweep)" />
            <line x1="100" y1="100" x2="183" y2="52" stroke="#F5E900" strokeWidth="1.5" />
          </g>
          {/* Contacts: one critical, two ordinary. */}
          <circle cx="138" cy="70" r="4" fill="#FF4545" />
          <circle cx="138" cy="70" r="9" fill="none" stroke="#FF4545" strokeOpacity="0.5" />
          <circle cx="66" cy="128" r="3" fill="#F5E900" />
          <circle cx="118" cy="150" r="2.5" fill="#F5E900" fillOpacity="0.7" />
          <circle cx="100" cy="100" r="3" fill="#F5E900" />
        </svg>
      </div>
    </div>
  );
}
