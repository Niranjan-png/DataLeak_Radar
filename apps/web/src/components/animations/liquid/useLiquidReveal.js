import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../../hooks/useReducedMotion.js';
import { LIQUID_DPR, clamp01, createLiquidLayer } from './renderer.js';
import { acquirePointer, readPointer, subscribeFrame } from './ticker.js';

/**
 * A liquid blob that follows the pointer (or wanders on its own) and uncovers a painted
 * under-layer — Molten Ink "reveal" mode.
 *
 * @param {{
 *   sectionRef: React.RefObject<HTMLElement>,
 *   canvasRef: React.RefObject<HTMLCanvasElement>,
 *   paint: (ctx: CanvasRenderingContext2D, origin: DOMRect) => void,
 * }} options  `paint` draws the hidden layer in CSS pixels (the context is pre-scaled).
 */
export function useLiquidReveal({ sectionRef, canvasRef, paint }) {
  const paintRef = useRef(paint);
  paintRef.current = paint;

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    // With reduced motion the static grid is the whole experience.
    if (!section || !canvas || prefersReducedMotion()) return undefined;

    const layer = createLiquidLayer(canvas);
    if (!layer) return undefined;

    let visible = false;
    const layout = () => {
      layer.resize(section);
      const under = document.createElement('canvas');
      under.width = canvas.width;
      under.height = canvas.height;
      const ctx = under.getContext('2d');
      if (!ctx) return;
      ctx.scale(LIQUID_DPR, LIQUID_DPR);
      paintRef.current(ctx, section.getBoundingClientRect());
      layer.setTexture(under);
    };
    layout();
    document.fonts?.ready?.then(layout);
    const ro = new ResizeObserver(layout);
    ro.observe(section);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(section);

    const releasePointer = acquirePointer();
    // A short chain that follows the target with lag gives the blob its liquid tail.
    const chain = Array.from({ length: 9 }, () => ({ x: 0, y: 0 }));
    let chainInit = false;
    let wander = 0;

    const unsubscribe = subscribeFrame((now) => {
      if (!visible) return;
      const r = section.getBoundingClientRect();
      const box = layer.box;
      const vh = window.innerHeight;
      const p = readPointer();
      const inside = p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom;
      wander += 0.004;
      const tx = inside ? p.x - r.left : box.w * (0.5 + 0.36 * Math.sin(wander * 2.1));
      const ty = inside
        ? p.y - r.top
        : clamp01((vh * 0.5 - r.top) / Math.max(1, box.h)) * box.h +
          Math.sin(wander * 3.3) * box.h * 0.08;
      if (!chainInit) {
        chain.forEach((c) => {
          c.x = tx;
          c.y = ty;
        });
        chainInit = true;
      }
      chain.forEach((c, i) => {
        const lead = i === 0 ? { x: tx, y: ty } : chain[i - 1];
        const k = i === 0 ? 0.06 : 0.2;
        c.x += (lead.x - c.x) * k;
        c.y += (lead.y - c.y) * k;
      });
      const base = Math.min(box.w, 1400) * 0.13;
      const blobs = chain.map((c, i) => ({
        x: c.x,
        y: c.y,
        r: base * (1 - i * 0.08) * (1 + 0.12 * Math.sin(now * 2.3 + i * 1.7)),
      }));
      const head = chain[0];
      for (let j = 0; j < 2; j++) {
        const a = now * (0.9 + j * 0.5) + j * 2.4;
        blobs.push({
          x: head.x + Math.cos(a) * base * 0.75,
          y: head.y + Math.sin(a) * base * 0.6,
          r: base * (0.42 - j * 0.08),
        });
      }
      layer.draw(blobs, { mode: 1, time: now });
    });

    return () => {
      unsubscribe();
      releasePointer();
      io.disconnect();
      ro.disconnect();
      layer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
