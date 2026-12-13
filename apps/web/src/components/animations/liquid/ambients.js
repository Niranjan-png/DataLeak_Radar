import { clamp01, easeOut3 } from './renderer.js';

/**
 * Ambient ink shapes, so liquid surfaces stay alive without a pointer (touch, keyboard users).
 * Each receives seconds since mount and the box of the first mask element (`anchor`).
 */

/**
 * The hanging drop from Molten Ink: a fat head over the wordmark with a thinning tail,
 * fourteen close blobs so the tail stays one piece.
 */
export function hangingDrop(t, { anchor }, { at = 0.24 } = {}) {
  if (!anchor) return [];
  const unit = anchor.h / 180;
  const k = easeOut3(clamp01((t - 0.35) / 0.6));
  if (k <= 0) return [];
  const blobs = [];
  for (let j = 0; j < 14; j++) {
    const u = j / 13;
    const wob = Math.sin(t * 1.7 - u * 4) * 6 * (1 - u);
    blobs.push({
      x: anchor.x + anchor.w * (at + 0.12 * u) + wob,
      y:
        anchor.y +
        anchor.h * (0.04 - 0.38 * u + 0.11 * u * u) +
        Math.sin(t * 2.1 - u * 3) * 3 * u,
      r: Math.max(14, 42 * (1 - u)) * unit * k,
    });
  }
  return blobs;
}

/** A slow pool of ink that drifts back and forth through the middle of the mask text. */
export function driftingPool(t, { box, anchor }) {
  if (!anchor) return [];
  const blobs = [];
  const cx = anchor.x + anchor.w * (0.5 + 0.28 * Math.sin(t * 0.22));
  const y0 = anchor.y + anchor.h * 0.58;
  const spread = Math.min(box.w * 0.22, anchor.w * 0.32);
  const n = 14;
  for (let j = 0; j <= n; j++) {
    const u = j / n;
    const bx = cx - spread + u * 2 * spread;
    const taper = Math.sin(Math.PI * u);
    blobs.push({
      x: bx,
      y: y0 + Math.sin(bx * 0.01 + t * 0.8) * 10,
      r: (12 + 20 * taper) * Math.min(1, anchor.h / 160),
    });
  }
  return blobs;
}
