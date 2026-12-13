import { Link } from 'react-router-dom';
import { Wordmark } from '../brand/RadarMark.jsx';

const PILL =
  'inline-flex h-8 items-center rounded-full border-[1.5px] border-molten-black px-3.5 text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors duration-200';

const SECTIONS = [
  { href: '#platform', label: 'Platform' },
  { href: '#capabilities', label: 'Capabilities' },
  { href: '#lifecycle', label: 'Lifecycle' },
];

export function LandingNav({ isAuthenticated }) {
  return (
    <nav
      aria-label="Primary"
      className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-[clamp(16px,2.4vw,34px)] py-[clamp(14px,2vw,26px)]"
    >
      <Link to="/" className="rounded-sm text-molten-black" aria-label="DataLeak Radar home">
        <Wordmark markClassName="h-6 w-6" />
      </Link>
      <div className="flex items-center gap-1.5">
        {SECTIONS.map((s) => (
          <a
            key={s.href}
            href={s.href}
            className={`${PILL} hidden text-molten-black hover:bg-molten-black hover:text-molten-yellow lg:inline-flex`}
          >
            {s.label}
          </a>
        ))}
        {isAuthenticated ? (
          <Link
            to="/overview"
            className={`${PILL} bg-molten-black text-molten-yellow hover:bg-black`}
          >
            Open console
          </Link>
        ) : (
          <>
            <Link
              to="/login"
              className={`${PILL} text-molten-black hover:bg-molten-black hover:text-molten-yellow`}
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className={`${PILL} hidden bg-molten-black text-molten-yellow hover:bg-black sm:inline-flex`}
            >
              Get started
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
