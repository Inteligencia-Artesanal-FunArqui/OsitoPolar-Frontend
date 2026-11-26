/**
 * Shared colour palette for JS consumers (charts, gauges, inline status colours).
 * The single source of truth is the --op-* tokens in src/style.css; this module reads
 * them at runtime. The hex fallbacks only cover non-DOM contexts (tests, SSR) and
 * must mirror style.css.
 */
const FALLBACK = {
  '--op-brand': '#1F5F8B',
  '--op-success': '#1E7A4C',
  '--op-warn': '#B26A00',
  '--op-danger': '#B3261E',
  '--op-info': '#1F5F8B',
  '--op-text': '#0F2A3D',
  '--op-text-muted': '#46606F',
  '--op-border': '#C3D6E4',
  '--op-series-1': '#1F5F8B',
  '--op-series-2': '#2A7F76',
  '--op-series-3': '#B26A00',
  '--op-series-4': '#B3261E',
  '--op-series-1-fill': 'rgba(31, 95, 139, 0.16)'
};

/** Resolve a design token to its computed value. */
export function cssVar(name) {
  if (typeof document !== 'undefined') {
    try {
      const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      if (value) return value;
    } catch { /* fall through to the fallback */ }
  }
  return FALLBACK[name];
}

/** normal | warning | critical -> status colour (success / warn / danger). */
export function statusColor(level) {
  if (level === 'critical') return cssVar('--op-danger');
  if (level === 'warning') return cssVar('--op-warn');
  return cssVar('--op-success');
}

/** Series colours for Chart.js datasets. */
export function chartColors() {
  return {
    primary: cssVar('--op-series-1'),
    primaryFill: cssVar('--op-series-1-fill'),
    secondary: cssVar('--op-series-2'),
    warn: cssVar('--op-series-3'),
    danger: cssVar('--op-series-4'),
    text: cssVar('--op-text-muted'),
    grid: cssVar('--op-border')
  };
}
