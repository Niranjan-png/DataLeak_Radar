/**
 * One requestAnimationFrame loop for every liquid layer and scroll effect on the page.
 * It runs only while something is subscribed and stops while the tab is hidden.
 */
const subscribers = new Set();
let raf = 0;
let visibilityBound = false;

function frame() {
  raf = 0;
  if (subscribers.size === 0 || document.hidden) return;
  const now = performance.now() / 1000;
  subscribers.forEach((fn) => fn(now));
  raf = requestAnimationFrame(frame);
}

function start() {
  if (!raf && subscribers.size > 0 && !document.hidden) {
    raf = requestAnimationFrame(frame);
  }
}

function onVisibility() {
  if (document.hidden) {
    cancelAnimationFrame(raf);
    raf = 0;
  } else {
    start();
  }
}

/**
 * @param {(nowSeconds: number) => void} fn
 * @returns {() => void} unsubscribe
 */
export function subscribeFrame(fn) {
  if (!visibilityBound && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
    visibilityBound = true;
  }
  subscribers.add(fn);
  start();
  return () => {
    subscribers.delete(fn);
    if (subscribers.size === 0 && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}

// ---- shared pointer: one passive listener, reference-counted ----
const pointer = { x: -1e4, y: -1e4 };
let pointerUsers = 0;
const onMove = (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
};

export function acquirePointer() {
  if (pointerUsers === 0) window.addEventListener('pointermove', onMove, { passive: true });
  pointerUsers += 1;
  return () => {
    pointerUsers -= 1;
    if (pointerUsers === 0) window.removeEventListener('pointermove', onMove);
  };
}

export function readPointer() {
  return pointer;
}
