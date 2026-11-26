import { cssVar } from '../shared/theme/palette.js';
import { prefersReducedMotion } from '../shared/animate-number.js';

/**
 * Chart.js plugin: shades the in-range band and draws dashed min / max lines behind the data.
 * Options come from `options.plugins.opBand = { min, max }`.
 */
export const bandPlugin = {
  id: 'opBand',
  beforeDatasetsDraw(chart, _args, opts) {
    if (opts?.min == null || opts?.max == null) return;
    const { ctx, chartArea, scales } = chart;
    const y = scales.y;
    if (!y || !chartArea) return;
    const top = Math.max(chartArea.top, Math.min(y.getPixelForValue(opts.max), chartArea.bottom));
    const bottom = Math.min(chartArea.bottom, Math.max(y.getPixelForValue(opts.min), chartArea.top));
    ctx.save();
    ctx.fillStyle = cssVar('--op-success-soft');
    ctx.globalAlpha = 0.85;
    ctx.fillRect(chartArea.left, top, chartArea.right - chartArea.left, Math.max(0, bottom - top));
    ctx.globalAlpha = 1;
    ctx.strokeStyle = cssVar('--op-success');
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    for (const v of [opts.min, opts.max]) {
      const py = y.getPixelForValue(v);
      if (py < chartArea.top || py > chartArea.bottom) continue;
      ctx.beginPath();
      ctx.moveTo(chartArea.left, py);
      ctx.lineTo(chartArea.right, py);
      ctx.stroke();
    }
    ctx.restore();
  }
};

/** Shared axis / animation defaults so every chart reads the same. */
export function baseOptions({ yTitle, yMin, yMax }) {
  const text = cssVar('--op-text-muted');
  const grid = cssVar('--op-border');
  const font = { family: cssVar('--op-font-ui') || 'sans-serif', size: 12 };
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: prefersReducedMotion() ? false : { duration: 700, easing: 'easeOutCubic' },
    scales: {
      x: { ticks: { color: text, font, maxRotation: 0, autoSkip: true, maxTicksLimit: 7 }, grid: { display: false } },
      y: {
        suggestedMin: yMin, suggestedMax: yMax,
        title: { display: !!yTitle, text: yTitle, color: text, font },
        ticks: { color: text, font, maxTicksLimit: 6, callback: (v) => `${Number(v).toFixed(0)}°` },
        grid: { color: grid }
      }
    }
  };
}
