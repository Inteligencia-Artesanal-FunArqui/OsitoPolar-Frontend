/**
 * Tween a number with requestAnimationFrame (ease-out). Reduced motion or no DOM = jump straight to the end.
 * Returns a cancel function so a newer update can replace a running one.
 */
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function animateNumber(from, to, onUpdate, duration = 600) {
  if (prefersReducedMotion() || typeof requestAnimationFrame === 'undefined' || from === to) {
    onUpdate(to);
    return () => {};
  }
  let raf = 0;
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    onUpdate(from + (to - from) * eased);
    if (p < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
