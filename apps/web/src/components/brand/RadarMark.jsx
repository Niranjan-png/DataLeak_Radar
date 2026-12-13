import { cn } from '../../utils/cn.js';

/** DataLeak Radar logomark: a radar scope with a single contact. Inherits `currentColor`. */
export function RadarMark({ className, title }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('h-5 w-5', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : 'true'}
      aria-label={title}
      fill="none"
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="5.5" stroke="currentColor" strokeWidth="1.5" opacity="0.55" />
      <path d="M12 12 L12 2 A10 10 0 0 1 21.2 8.1 Z" fill="currentColor" opacity="0.9" />
      <circle cx="16.6" cy="15.4" r="1.6" fill="currentColor" />
    </svg>
  );
}

/** Logomark + product name lockup. */
export function Wordmark({ className, markClassName, subtitle }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <RadarMark className={markClassName} />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[15px] font-extrabold tracking-[-0.03em]">
          DataLeak Radar
        </span>
        {subtitle ? (
          <span className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.16em] opacity-60">
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
