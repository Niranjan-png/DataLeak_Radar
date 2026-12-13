const ITEMS = ['PDF', 'DOCX', 'XLSX', 'CSV', 'TXT', 'JSON', 'GitHub repositories'];

/** A slow ticker of supported sources. Duplicated once so the loop is seamless. */
export function SignalMarquee() {
  const row = (hidden) => (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {ITEMS.map((item) => (
        <li key={item} className="flex items-center">
          <span className="px-6 font-display text-[clamp(22px,3vw,40px)] font-extrabold uppercase tracking-[-0.03em]">
            {item}
          </span>
          <span className="h-2.5 w-2.5 rotate-45 bg-molten-yellow" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="overflow-hidden border-y border-white/10 bg-molten-black py-5 text-ink-primary">
      <p className="sr-only">Supported sources: {ITEMS.join(', ')}.</p>
      <div className="marquee-track flex w-max" aria-hidden="true">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
