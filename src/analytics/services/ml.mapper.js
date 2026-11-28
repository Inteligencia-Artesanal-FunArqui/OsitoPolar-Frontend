// Pure mappers for the Analytics ML endpoints (forecast, anomalies, maintenance risk, fleet overview).
// Defensive on purpose: the backend may send nulls, aliases (name/feature, weight/contribution, lastSeen/lastReadingTime)
// or insufficientData, and none of that may crash a page.

const num = v => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const clamp01 = v => Math.min(1, Math.max(0, v));
const ms = v => { const t = Date.parse(v); return Number.isFinite(t) ? t : null; };
const norm = v => String(v ?? '').trim().replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[\s-]+/g, '_').toLowerCase();

function modelOf(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return { kind: raw.kind ?? null, version: raw.version ?? null, trainedAt: raw.trainedAt ?? null, metrics: raw.metrics ?? {} };
}

// Backend ML diagnostics (Analytics MlServices / SeriesPrep / forecaster) are English free text; map them to i18n keys.
const REASON_RULES = [
  [/model.*not.*trained|no.*trained model|not_trained/, 'modelNotTrained'],
  [/^(no recent telemetry|no recent data|no_recent_telemetry)/, 'noRecentTelemetry'],
  [/not enough recent telemetry|not_enough_recent_telemetry/, 'notEnoughRecentTelemetry'],
  [/^(empty window|no data in window)/, 'noData'],
  [/contiguous points|need at least|insufficient/, 'insufficientHistory']
];
/** i18n key (`ml.reason.*`) for a known backend reason, or null so the caller shows the generic fallback. */
export function mlReasonKey(reason) {
  const r = String(reason ?? '').trim().toLowerCase();
  if (!r) return null;
  const hit = REASON_RULES.find(([re]) => re.test(r));
  return hit ? `ml.reason.${hit[1]}` : null;
}

/** Forecast: points as { ts (ms), value, lower, upper }; no points = insufficient data. */
export function forecastFromApi(raw) {
  if (!raw || typeof raw !== 'object') return { generatedAt: null, model: null, points: [], insufficientData: true, reason: null };
  const points = (Array.isArray(raw.points) ? raw.points : []).map(p => {
    const ts = ms(p?.ts), value = num(p?.value);
    if (ts === null || value === null) return null;
    const lower = num(p.lower), upper = num(p.upper);
    return { ts, value, lower: Math.min(lower ?? value, value), upper: Math.max(upper ?? value, value) };
  }).filter(Boolean).sort((a, b) => a.ts - b.ts);
  return {
    generatedAt: raw.generatedAt ?? null, model: modelOf(raw.model), points,
    insufficientData: raw.insufficientData === true || points.length === 0, reason: raw.reason ?? null
  };
}

export const ANOMALY_KINDS = ['spike', 'change_point', 'drift', 'door_open'];
const SEVERITIES = ['info', 'warning', 'critical'];

/** Newest first. Accepts a bare array or { items }. */
export function anomaliesFromApi(raw) {
  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
  return list.map(a => {
    const ts = ms(a?.ts);
    if (ts === null) return null;
    const kind = norm(a.kind) || 'spike';
    const severity = SEVERITIES.includes(norm(a.severity)) ? norm(a.severity) : 'info';
    return { id: a.id ?? `${ts}-${kind}`, ts, kind, severity, score: clamp01(num(a.score) ?? 0), acknowledged: a.acknowledged === true };
  }).filter(Boolean).sort((a, b) => b.ts - a.ts);
}

const SHAPE = { spike: 'triangle', change_point: 'rectRot', drift: 'circle', door_open: 'rect' };
const TOKEN = { critical: '--op-danger', warning: '--op-warn', info: '--op-info' };
/** Chart marker for an anomaly: the shape carries the kind, the colour token carries the severity. */
export function anomalyMarker(kind, severity) {
  return { pointStyle: SHAPE[kind] ?? 'rectRounded', token: TOKEN[severity] ?? TOKEN.info };
}

const levelOf = score => (score < 0.25 ? 'low' : score < 0.5 ? 'moderate' : score < 0.75 ? 'high' : 'critical');
const LEVELS = ['low', 'moderate', 'high', 'critical'];

/** Maintenance risk; at most 3 factors, strongest first. */
export function riskFromApi(raw) {
  if (!raw || typeof raw !== 'object') return { riskScore: null, level: null, predictedWindowDays: null, topFactors: [], recommendedAction: '', model: null, insufficientData: true, reason: null };
  const score = num(raw.riskScore);
  const riskScore = score === null ? null : clamp01(score);
  const topFactors = (Array.isArray(raw.topFactors) ? raw.topFactors : []).map(f => ({
    name: f?.name ?? f?.feature ?? '', description: f?.description ?? '', weight: num(f?.weight ?? f?.contribution) ?? 0
  })).filter(f => f.name || f.description).sort((a, b) => b.weight - a.weight).slice(0, 3);
  const model = modelOf(raw.model);
  if (model) model.kind = model.kind === 'ml' ? 'ml' : 'rule_based';
  return {
    riskScore,
    level: riskScore === null ? null : LEVELS.includes(norm(raw.riskLevel)) ? norm(raw.riskLevel) : levelOf(riskScore),
    predictedWindowDays: num(raw.predictedWindowDays), topFactors, recommendedAction: raw.recommendedAction ?? '',
    model, insufficientData: raw.insufficientData === true || riskScore === null, reason: raw.reason ?? null
  };
}

const STATUSES = ['normal', 'warning', 'critical', 'unknown'];

/** Fleet overview with nullable temperature, `unknown` status and a summary derived when the backend omits it. */
export function overviewFromApi(raw) {
  const equipments = (Array.isArray(raw?.equipments) ? raw.equipments : []).map(e => ({
    equipmentId: e?.equipmentId ?? e?.id ?? null,
    lastTemperature: num(e?.lastTemperature),
    status: STATUSES.includes(norm(e?.status)) ? norm(e.status) : 'unknown',
    lastSeen: e?.lastSeen ?? e?.lastReadingTime ?? null,
    timeInRangePct: num(e?.timeInRangePct),
    readingsCount: num(e?.readingsCount) ?? 0
  }));
  const withData = equipments.filter(e => e.timeInRangePct !== null);
  const s = raw?.summary ?? {};
  return {
    equipments,
    summary: {
      totalEquipments: num(s.totalEquipments) ?? equipments.length,
      unknownCount: num(s.unknownCount) ?? equipments.filter(e => e.status === 'unknown').length,
      avgTimeInRangePct: num(s.avgTimeInRangePct) ?? (withData.length ? Math.round(withData.reduce((a, e) => a + e.timeInRangePct, 0) / withData.length) : null),
      totalReadings: num(s.totalReadings) ?? equipments.reduce((a, e) => a + e.readingsCount, 0)
    }
  };
}

/**
 * Chart.js-ready { x (ms), y } series. The forecast line starts on the last real reading (no gap) and its band is
 * a lower/upper pair; anomaly markers snap onto the nearest historical reading so they sit on the line.
 * `history` rows: { timestamp, temperature } in any order.
 */
export function forecastSeries({ history = [], forecast = null, anomalies = [], now = Date.now() }) {
  const hist = history.map(r => ({ x: Date.parse(r.timestamp), y: Number(r.temperature) }))
    .filter(p => Number.isFinite(p.x) && Number.isFinite(p.y)).sort((a, b) => a.x - b.x);
  const usable = forecast && !forecast.insufficientData && forecast.points.length > 0;
  const pts = usable ? forecast.points : [];
  const last = hist.length ? hist[hist.length - 1] : null;
  const anchor = last ? { x: now, y: last.y } : null;
  const nearest = ts => hist.reduce((best, p) => (best === null || Math.abs(p.x - ts) < Math.abs(best.x - ts) ? p : best), null);
  // only anomalies inside the plotted window sit on the line; older ones would be snapped to an unrelated reading
  const from = hist.length ? hist[0].x : Infinity;
  const marks = anomalies.filter(a => a.ts >= from && a.ts <= now)
    .map(a => { const p = nearest(a.ts); return p ? { x: a.ts, y: p.y, anomaly: a } : null; }).filter(Boolean);
  return {
    now,
    history: hist,
    forecast: usable ? [...(anchor ? [anchor] : []), ...pts.map(p => ({ x: p.ts, y: p.value }))] : [],
    lower: usable ? [...(anchor ? [anchor] : []), ...pts.map(p => ({ x: p.ts, y: p.lower }))] : [],
    upper: usable ? [...(anchor ? [anchor] : []), ...pts.map(p => ({ x: p.ts, y: p.upper }))] : [],
    anomalies: marks,
    hasBand: usable
  };
}

/**
 * Runs the three ML fetchers side by side; each part falls back to null on its own so one 5xx never blanks the rest.
 * @param {{forecast: Function, anomalies: Function, risk: Function}} fetchers
 */
export async function settleUnitMl({ forecast, anomalies, risk }) {
  const [f, a, r] = await Promise.allSettled([forecast(), anomalies(), risk()]);
  const ok = x => (x.status === 'fulfilled' ? x.value : null);
  return { forecast: ok(f), anomalies: ok(a), risk: ok(r) };
}
