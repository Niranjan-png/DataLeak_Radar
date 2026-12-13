import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../hooks/useReducedMotion.js';
import { cn } from '../../utils/cn.js';

/** Rises content in once when it first enters the viewport. CSS-only motion, no WebGL. */
export function Reveal({ as: Tag = 'div', delay = 0, className, children, ...props }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(prefersReducedMotion);

  useEffect(() => {
    if (shown || !ref.current) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [shown]);

  return (
    <Tag
      ref={ref}
      style={{ transitionDelay: shown ? `${delay}ms` : undefined }}
      className={cn(
        'transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
        shown ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0',
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}
