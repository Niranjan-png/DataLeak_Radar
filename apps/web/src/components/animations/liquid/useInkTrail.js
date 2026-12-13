import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../../hooks/useReducedMotion.js';
import { LIQUID_DPR, createLiquidLayer, hexToInk, inkLife, paintTextMask } from './renderer.js';
import { acquirePointer, readPointer, subscribeFrame } from './ticker.js';

/**
 * Pointer-following liquid ink over a container. Where the ink crosses the mask
 * elements' text it turns to iridescent chrome (Molten Ink "ink" mode).
 *
 * @param {{
 *   containerRef: React.RefObject<HTMLElement>,
 *   canvasRef: React.RefObject<HTMLCanvasElement>,
 *   maskRefs?: React.RefObject<HTMLElement>[],
 *   ink?: string,
 *   radius?: number,
 *   ambient?: (time: number, ctx: { box: {w:number,h:number}, anchor: {x:number,y:number,w:number,h:number} | null }) => {x:number,y:number,r:number}[],
 * }} options
 */
export function useInkTrail({
  containerRef,
  canvasRef,
  maskRefs = [],
  ink = '#0D0D0D',
  radius = 24,
  ambient,
}) {
  // Keep the latest callbacks without re-running the effect.
  const ambientRef = useRef(ambient);
  ambientRef.current = ambient;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const layer = createLiquidLayer(canvas);
    if (!layer) return undefined;

    const still = prefersReducedMotion();
    const inkRgb = hexToInk(ink);
    let anchor = null;
    let visible = false;
    let alive = true;

    const layout = () => {
      if (!alive) return;
      layer.resize(container);
      const origin = container.getBoundingClientRect();
      const mask = document.createElement('canvas');
      mask.width = canvas.width;
      mask.height = canvas.height;
      const mctx = mask.getContext('2d');
      anchor = null;
      maskRefs.forEach((ref) => {
        const el = ref.current;
        if (!el || !mctx) return;
        paintTextMask(mctx, el, origin);
        if (!anchor) {
          const r = el.getBoundingClientRect();
          anchor = { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
        }
      });
      layer.setTexture(mask);
      if (still) drawStill();
    };

    const drawStill = () => {
      // A settled moment of the ambient ink, frozen: the composition stays, the motion does not.
      const blobs = ambientRef.current ? ambientRef.current(10, { box: layer.box, anchor }) : [];
      if (blobs.length) layer.draw(blobs, { ink: inkRgb, time: 0 });
      else layer.clear();
    };

    layout();
    document.fonts?.ready?.then(layout);
    const ro = new ResizeObserver(layout);
    ro.observe(container);

    if (still) {
      return () => {
        alive = false;
        ro.disconnect();
        layer.dispose();
      };
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(container);

    const releasePointer = acquirePointer();
    const trail = [];
    let lastX = -1e4;
    let lastY = -1e4;
    let wasEmpty = false;
    const t0 = performance.now() / 1000;

    const unsubscribe = subscribeFrame((now) => {
      if (!visible) return;
      const rect = container.getBoundingClientRect();
      const p = readPointer();
      const lx = p.x - rect.left;
      const ly = p.y - rect.top;
      const inside = lx > 0 && ly > 0 && lx < rect.width && ly < rect.height;

      if (inside) {
        const d = Math.hypot(p.x - lastX, p.y - lastY);
        if (d > 14) {
          const fresh = lastX < -1e3;
          const speed = Math.min(1, d / 60);
          const steps = fresh ? 1 : Math.min(6, Math.ceil(d / 22));
          for (let s = 1; s <= steps; s++) {
            const f = s / steps;
            trail.push({
              x: fresh ? lx : lx - (p.x - lastX) * (1 - f),
              y: fresh ? ly : ly - (p.y - lastY) * (1 - f),
              r: radius * (0.85 + 0.5 * speed),
              born: now,
              hold: 0.4,
            });
            if (trail.length > 48) trail.shift();
          }
          lastX = p.x;
          lastY = p.y;
        }
      } else {
        lastX = -1e4;
        lastY = -1e4;
      }

      const blobs = ambientRef.current
        ? ambientRef.current(now - t0, { box: layer.box, anchor })
        : [];
      for (let i = trail.length - 1; i >= 0; i--) {
        const b = trail[i];
        const k = inkLife(now - b.born, b.hold);
        if (k <= 0) {
          trail.splice(i, 1);
          continue;
        }
        blobs.push({ x: b.x, y: b.y + (1 - k) * 18, r: b.r * Math.sqrt(k) });
      }

      if (blobs.length === 0) {
        if (!wasEmpty) layer.clear();
        wasEmpty = true;
        return;
      }
      wasEmpty = false;
      layer.draw(blobs.slice(-64), { ink: inkRgb, time: now });
    });

    return () => {
      alive = false;
      unsubscribe();
      releasePointer();
      io.disconnect();
      ro.disconnect();
      layer.dispose();
    };
    // Mask refs and ink are read once per mount, as in the original template.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export { LIQUID_DPR };
