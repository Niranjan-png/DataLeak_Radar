import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../hooks/useReducedMotion.js';
import { subscribeFrame } from './liquid/ticker.js';

/**
 * Runs `onFrame({ rect, vh, still })` on the shared ticker while `ref` is near the viewport.
 * With reduced motion it runs once with `still: true` so the final state is shown.
 */
export function useScrollFrame(ref, onFrame) {
  const fnRef = useRef(onFrame);
  fnRef.current = onFrame;

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    if (prefersReducedMotion()) {
      fnRef.current({ rect: el.getBoundingClientRect(), vh: window.innerHeight, still: true });
      return undefined;
    }

    let unsubscribe = null;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !unsubscribe) {
          unsubscribe = subscribeFrame(() =>
            fnRef.current({
              rect: el.getBoundingClientRect(),
              vh: window.innerHeight,
              still: false,
            }),
          );
        } else if (!entry.isIntersecting && unsubscribe) {
          unsubscribe();
          unsubscribe = null;
        }
      },
      { rootMargin: '120px 0px' },
    );
    io.observe(el);

    return () => {
      io.disconnect();
      unsubscribe?.();
    };
  }, [ref]);
}
