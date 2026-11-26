/**
 * Pure fleet helpers shared by dashboard, list, detail and analytics.
 * Works on Equipment instances (getTemperatureStatus / statusToken) so thresholds stay in one place.
 */

/**
 * normal inside the range; warning up to 20% of the range width outside it; critical beyond that.
 * (Measured from the nearest bound: the old check compared against both bounds, so any excursion read as critical.)
 */
export function temperatureLevel(value, min, max) {
  if (value >= min && value <= max) return 'normal';
  const outside = value < min ? min - value : value - max;
  return outside > Math.abs(max - min) * 0.2 ? 'critical' : 'warning';
}

/** 'critical' | 'warning' | 'normal' | 'maintenance' | 'offline' - what a unit is doing right now. */
export function unitState(eq) {
  const token = eq.statusToken;
  if (token === 'error') return 'offline';
  if (token === 'maintenance') return 'maintenance';
  return eq.getTemperatureStatus();
}

/**
 * Problem that deserves an alert, or null.
 * Maintenance is expected downtime, and a unit that is powered off or inactive is not "drifting".
 * @returns {{severity: 'danger'|'warning', reason: 'offline'|'high'|'low'}|null}
 */
export function unitIssue(eq) {
  if (eq.statusToken === 'error') return { severity: 'danger', reason: 'offline' };
  if (eq.statusToken !== 'active' || !eq.isPoweredOn) return null;
  const level = eq.getTemperatureStatus();
  if (level === 'normal') return null;
  return {
    severity: level === 'critical' ? 'danger' : 'warning',
    reason: eq.currentTemperature > eq.optimalTemperatureMax ? 'high' : 'low'
  };
}

const RANK = { danger: 0, warning: 1 };

/** Units with an issue, worst first (danger before warning, then biggest distance from the range). */
export function attentionList(list) {
  const gap = (e) => Math.max(e.optimalTemperatureMin - e.currentTemperature, e.currentTemperature - e.optimalTemperatureMax, 0);
  return list
    .map((eq) => ({ eq, issue: unitIssue(eq) }))
    .filter((x) => x.issue)
    .sort((a, b) => RANK[a.issue.severity] - RANK[b.issue.severity] || gap(b.eq) - gap(a.eq));
}

/** Counts behind the dashboard KPI row. */
export function fleetCounts(list) {
  const counts = { total: list.length, inRange: 0, critical: 0, warning: 0, maintenance: 0, offline: 0 };
  for (const eq of list) {
    const s = unitState(eq);
    if (s === 'normal') counts.inRange++;
    else if (s === 'critical') counts.critical++;
    else if (s === 'warning') counts.warning++;
    else if (s === 'maintenance') counts.maintenance++;
    else counts.offline++;
  }
  return counts;
}

/** Sort weight: problems first. */
export const STATE_WEIGHT = { critical: 0, offline: 1, warning: 2, maintenance: 3, normal: 4 };
