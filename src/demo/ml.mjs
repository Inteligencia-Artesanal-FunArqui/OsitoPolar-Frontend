// Deterministic synthetic ML outputs for the demo adapter, shaped like the Analytics endpoints
// (forecast / anomalies / maintenance-forecast). Derived from the same equipment state as the readings generator,
// so the drifting XK-400 (unit 1) forecasts a worse trend, shows drift + spikes and reads as high risk.
import { temperatureSeries } from './analytics.mjs';
import { tempStatus } from './core.mjs';

const rnd = n => { const x = Math.sin(n * 78.233) * 43758.5453; return x - Math.floor(x); };
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const Z = c => (c >= 0.99 ? 2.58 : c >= 0.95 ? 1.96 : c >= 0.9 ? 1.64 : c >= 0.8 ? 1.28 : 0.67);
const HOUR = 3600000;

/** A unit that is off / out of service has no recent telemetry: every ML endpoint answers insufficientData. */
export const hasTelemetry = e => e.isPoweredOn !== false && e.status !== 'OutOfService';
/** How far outside the optimal range, as a fraction of the range width (0 when inside). */
const gapOf = e => Math.max(e.optimalTemperatureMin - e.currentTemperature, e.currentTemperature - e.optimalTemperatureMax, 0) / (Math.abs(e.optimalTemperatureMax - e.optimalTemperatureMin) || 1);
const isDrifting = e => hasTelemetry(e) && gapOf(e) > 0.5;

const MODEL_TRAINED = now => new Date(now.getTime() - 5 * HOUR).toISOString();

export function forecast(e, { horizonHours = 24, confidence = 0.9, now = new Date() }) {
  const base = { generatedAt: now.toISOString() };
  if (!hasTelemetry(e)) return { ...base, model: null, points: [], insufficientData: true, reason: 'No hay telemetría reciente de esta unidad.' };
  const steps = Math.round(horizonHours * 4); // one point every 15 minutes
  const drift = isDrifting(e) ? (e.currentTemperature > e.optimalTemperatureMax ? 1 : -1) * 0.045 : 0; // °C per hour, keeps getting worse
  const amp = Math.abs(e.setTemperature) > 10 ? 0.6 : 0.35;
  const z = Z(confidence);
  const points = Array.from({ length: steps }, (_, i) => {
    const k = i + 1, h = k / 4;
    const cycle = Math.sin((now.getTime() / HOUR + h) * 0.9 + e.id) * amp * 0.5;
    const value = r2(e.currentTemperature + drift * h + cycle);
    const half = z * (0.18 + 0.075 * Math.sqrt(k)); // widens with the horizon
    return { ts: new Date(now.getTime() + k * 900000).toISOString(), value, lower: r2(value - half), upper: r2(value + half) };
  });
  return {
    ...base,
    model: { kind: 'ssa', version: '2026.11.1', trainedAt: MODEL_TRAINED(now), trainedThrough: new Date(now.getTime() - HOUR).toISOString(), metrics: { mae: r2(0.22 + rnd(e.id) * 0.2), rmse: r2(0.31 + rnd(e.id + 3) * 0.25), mape: r2(1 + rnd(e.id + 5)), interval_coverage: r2(confidence - 0.02), holdout_steps: 96 } },
    points, insufficientData: false, reason: null
  };
}

export function anomalies(e, { days = 7, now = new Date() }) {
  const out = [];
  const add = (hoursAgo, kind, score, severity) => {
    const ts = new Date(now.getTime() - hoursAgo * HOUR);
    if (ts.getTime() < now.getTime() - days * 24 * HOUR) return;
    out.push({ id: e.id * 100 + out.length + 1, ts: ts.toISOString(), kind, score: r2(score), severity, acknowledged: hoursAgo > 60 });
  };
  if (hasTelemetry(e)) {
    if (isDrifting(e)) {
      add(2, 'drift', 0.93, 'critical');
      add(6, 'spike', 0.88, 'critical');
      add(15, 'spike', 0.71, 'warning');
      add(20, 'change_point', 0.82, 'warning');
      add(70, 'spike', 0.55, 'warning');
      add(96, 'door_open', 0.35, 'info');
      add(130, 'door_open', 0.3, 'info');
    } else if (gapOf(e) > 0) {
      add(9, 'spike', 0.52, 'warning');
      add(40, 'door_open', 0.33, 'info');
    } else if (e.id % 3 === 0) {
      add(28, 'door_open', 0.31, 'info');
      add(100, 'door_open', 0.28, 'info');
    } // other healthy units: a quiet week, no anomalies at all
  }
  out.sort((a, b) => b.ts.localeCompare(a.ts));
  return { days, scannedAt: now.toISOString(), insufficientData: !hasTelemetry(e), items: out };
}

const levelOf = s => (s < 0.25 ? 'low' : s < 0.5 ? 'moderate' : s < 0.75 ? 'high' : 'critical');

export function maintenanceRisk(e, { now = new Date() }) {
  const base = { generatedAt: now.toISOString() };
  if (!hasTelemetry(e)) return { ...base, riskScore: null, riskLevel: null, predictedWindowDays: null, topFactors: [], recommendedAction: '', model: { kind: 'rule_based', version: '1.0' }, insufficientData: true, reason: 'No hay telemetría reciente de esta unidad.' };
  const gap = gapOf(e);
  const energy = Math.max(0, e.energyConsumptionCurrent / (e.energyConsumptionAverage || 1) - 1);
  const score = r2(Math.min(0.99, 0.06 + rnd(e.id * 7) * 0.08 + Math.min(1, gap * 1.2) * 0.72 + Math.min(0.2, energy * 0.5)));
  const level = levelOf(score);
  const factors = [];
  if (gap > 0) factors.push({ feature: 'temp_drift', value: r1(e.currentTemperature - e.setTemperature), contribution: r2(Math.min(0.7, 0.2 + gap * 0.4)), description: `Temperatura ${r1(e.currentTemperature)}°C fuera del rango óptimo y sin recuperarse.` });
  if (energy > 0.05) factors.push({ feature: 'energy_over_avg', value: r2(energy), contribution: r2(Math.min(0.4, 0.1 + energy)), description: 'Consumo de energía por encima de su promedio.' });
  if (isDrifting(e) || e.id % 3 === 0) factors.push({ feature: 'door_open_count', value: 6, contribution: 0.12, description: 'Aperturas de puerta frecuentes en los últimos 7 días.' });
  if (!factors.length) factors.push({ feature: 'unit_age', value: 3, contribution: 0.06, description: 'Antigüedad de la unidad dentro de lo normal.' });
  const action = level === 'critical' || level === 'high' ? 'Programa una visita técnica esta semana.' : level === 'moderate' ? 'Revisa la unidad en el próximo mantenimiento.' : 'Sin acción necesaria por ahora.';
  return {
    ...base, riskScore: score, riskLevel: level, predictedWindowDays: Math.max(2, Math.round(30 * (1 - score)) + 2),
    topFactors: factors, recommendedAction: action,
    model: e.id === 8 ? { kind: 'rule_based', version: '1.0' } : { kind: 'ml', version: '2026.11.1', trainedAt: MODEL_TRAINED(now) },
    insufficientData: false, reason: null
  };
}

/** Per-unit fleet row; timeInRangePct comes from the same 24 h series the charts use. */
export function overviewRow(e, now) {
  if (!hasTelemetry(e)) return { equipmentId: e.id, lastTemperature: null, lastEnergyReading: null, status: 'unknown', lastReadingTime: null, lastSeen: new Date(now.getTime() - 6 * HOUR).toISOString(), timeInRangePct: null, readingsCount: 0 };
  const series = temperatureSeries(e, { hours: 24, limit: 96, now });
  const inRange = series.filter(r => tempStatus(r.value, e) === 'normal').length;
  return { equipmentId: e.id, lastTemperature: e.currentTemperature, lastEnergyReading: e.energyConsumptionCurrent, status: tempStatus(e.currentTemperature, e), lastReadingTime: now.toISOString(), lastSeen: now.toISOString(), timeInRangePct: Math.round((inRange / series.length) * 100), readingsCount: series.length };
}
