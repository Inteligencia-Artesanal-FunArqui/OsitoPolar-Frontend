// B5b: ML analytics mappers (forecast / anomalies / maintenance risk / overview) + their demo endpoints.
import test from 'node:test';
import assert from 'node:assert/strict';
import { forecastFromApi, anomaliesFromApi, riskFromApi, overviewFromApi, anomalyMarker, forecastSeries, ANOMALY_KINDS } from '../analytics/services/ml.mapper.js';
import { createDemoAdapter } from './mock-api.mjs';

const NOW = Date.parse('2026-11-27T12:00:00Z');
const iso = ms => new Date(ms).toISOString();

test('forecast mapper: backend shape -> ms points with ordered bands', () => {
  const f = forecastFromApi({
    generatedAt: iso(NOW), model: { kind: 'ssa', version: '3', trainedAt: iso(NOW - 3600e3), metrics: { mae: 0.3, rmse: 0.4 } },
    points: [{ ts: iso(NOW + 900e3), value: -18, lower: -19, upper: -17 }, { ts: iso(NOW + 1800e3), value: -18.2, lower: null, upper: null }, { ts: 'garbage', value: 1 }, { ts: iso(NOW + 2700e3), value: null }],
    insufficientData: false
  });
  assert.equal(f.insufficientData, false);
  assert.equal(f.points.length, 2, 'bad ts / null value dropped');
  assert.equal(f.points[0].ts, NOW + 900e3);
  assert.deepEqual([f.points[1].lower, f.points[1].upper], [-18.2, -18.2], 'missing band collapses onto the value');
  assert.equal(f.model.metrics.rmse, 0.4);
});

test('forecast mapper: insufficientData / empty / null never crash and carry a reason', () => {
  const a = forecastFromApi({ insufficientData: true, reason: 'no_recent_telemetry', points: [] });
  assert.equal(a.insufficientData, true);
  assert.equal(a.reason, 'no_recent_telemetry');
  assert.deepEqual(a.points, []);
  assert.equal(forecastFromApi({ points: [] }).insufficientData, true, 'no points means insufficient');
  const n = forecastFromApi(null);
  assert.equal(n.insufficientData, true);
  assert.equal(n.model, null);
});

test('anomalies mapper: newest first, accepts array or {items}, normalises kind / severity / score', () => {
  const raw = [
    { ts: iso(NOW - 7200e3), kind: 'spike', score: 0.8, severity: 'warning', acknowledged: false },
    { id: 9, ts: iso(NOW - 600e3), kind: 'drift', score: 1.7, severity: 'critical', acknowledged: true },
    { ts: iso(NOW - 3600e3), kind: 'weird', score: null, severity: 'huge' },
    { ts: 'nope', kind: 'spike' }
  ];
  const list = anomaliesFromApi(raw);
  assert.equal(list.length, 3, 'invalid timestamp dropped');
  assert.deepEqual(list.map(a => a.kind), ['drift', 'weird', 'spike']);
  assert.equal(list[0].id, 9);
  assert.equal(list[0].score, 1, 'score clamped 0..1');
  assert.equal(list[1].severity, 'info', 'unknown severity falls back to info');
  assert.equal(list[1].score, 0);
  assert.equal(list[2].acknowledged, false);
  assert.ok(list[2].id, 'stable fallback id');
  assert.deepEqual(anomaliesFromApi({ items: [raw[1]], insufficientData: false }).map(a => a.id), [9]);
  assert.deepEqual(anomaliesFromApi(null), []);
  assert.deepEqual(anomaliesFromApi({}), []);
});

test('anomaly markers: one shape per kind, one colour token per severity', () => {
  const shapes = ANOMALY_KINDS.map(k => anomalyMarker(k, 'info').pointStyle);
  assert.equal(new Set(shapes).size, ANOMALY_KINDS.length, 'shape is unique per kind (not colour-only)');
  assert.equal(anomalyMarker('spike', 'critical').token, '--op-danger');
  assert.equal(anomalyMarker('spike', 'warning').token, '--op-warn');
  assert.equal(anomalyMarker('spike', 'info').token, '--op-info');
  assert.ok(anomalyMarker('mystery', 'x').pointStyle, 'unknown kind still renders');
});

test('risk mapper: ml shape, factor aliases, top 3 by weight', () => {
  const r = riskFromApi({
    generatedAt: iso(NOW), riskScore: 0.91, riskLevel: 'critical', predictedWindowDays: 3, recommendedAction: 'Schedule a technician',
    topFactors: [
      { feature: 'door', value: 4, contribution: 0.1, description: 'Door opened often' },
      { name: 'drift', description: 'Temperature drift', weight: 0.6 },
      { feature: 'energy', contribution: 0.2, description: 'Energy above average' },
      { name: 'age', description: 'Unit age', weight: 0.05 }
    ],
    model: { kind: 'ml', version: '2', trainedAt: iso(NOW) }, insufficientData: false
  });
  assert.equal(r.riskScore, 0.91);
  assert.equal(r.level, 'critical');
  assert.equal(r.topFactors.length, 3);
  assert.deepEqual(r.topFactors.map(f => f.name), ['drift', 'energy', 'door']);
  assert.equal(r.model.kind, 'ml');
  assert.equal(r.insufficientData, false);
});

test('risk mapper: rule_based, level derived from score, null score = insufficient, bad input safe', () => {
  const rb = riskFromApi({ riskScore: 0.3, model: { kind: 'rule_based', version: '1' } });
  assert.equal(rb.model.kind, 'rule_based');
  assert.equal(rb.level, 'moderate');
  assert.deepEqual(rb.topFactors, []);
  assert.equal(riskFromApi({ riskScore: 1.8 }).riskScore, 1, 'clamped');
  assert.equal(riskFromApi({ riskScore: 0.05 }).level, 'low');
  assert.equal(riskFromApi({ riskScore: 0.8 }).level, 'critical');
  const ins = riskFromApi({ riskScore: null, insufficientData: true, reason: 'few_data' });
  assert.equal(ins.insufficientData, true);
  assert.equal(ins.riskScore, null);
  assert.equal(riskFromApi(undefined).insufficientData, true);
  assert.equal(riskFromApi({ riskScore: 0.5, model: { kind: 'other' } }).model.kind, 'rule_based');
});

test('overview mapper: nullable temperature, unknown status, fleet summary with null average', () => {
  const o = overviewFromApi({
    equipments: [
      { equipmentId: 1, lastTemperature: -12.4, status: 'critical', lastReadingTime: iso(NOW), timeInRangePct: 10, readingsCount: 96 },
      { equipmentId: 9, lastTemperature: null, status: 'unknown', lastSeen: iso(NOW - 6 * 3600e3), timeInRangePct: null, readingsCount: 0 },
      { equipmentId: 5, lastTemperature: 2.1, status: 'Normal', lastReadingTime: iso(NOW), timeInRangePct: 100, readingsCount: 96 },
      { equipmentId: 7, status: 'strange' }
    ],
    summary: { totalEquipments: 4, unknownCount: 2, avgTimeInRangePct: 55, totalReadings: 192 }
  });
  assert.equal(o.equipments[1].status, 'unknown');
  assert.equal(o.equipments[1].lastTemperature, null);
  assert.equal(o.equipments[1].lastSeen, iso(NOW - 6 * 3600e3), 'lastSeen alias kept');
  assert.equal(o.equipments[2].status, 'normal');
  assert.equal(o.equipments[3].status, 'unknown');
  assert.equal(o.equipments[3].timeInRangePct, null);
  assert.equal(o.summary.avgTimeInRangePct, 55);
  assert.equal(o.summary.unknownCount, 2);
  assert.equal(o.summary.totalReadings, 192);
});

test('overview mapper: missing summary is derived from the units; empty / null safe', () => {
  const o = overviewFromApi({ equipments: [{ equipmentId: 1, status: 'normal', timeInRangePct: 80, readingsCount: 10 }, { equipmentId: 2, status: 'unknown', timeInRangePct: null, readingsCount: 0 }, { equipmentId: 3, status: 'warning', timeInRangePct: 60, readingsCount: 5 }] });
  assert.equal(o.summary.avgTimeInRangePct, 70, 'average ignores units without data');
  assert.equal(o.summary.unknownCount, 1);
  assert.equal(o.summary.totalReadings, 15);
  const e = overviewFromApi(null);
  assert.deepEqual(e.equipments, []);
  assert.equal(e.summary.avgTimeInRangePct, null);
  assert.equal(overviewFromApi({ equipments: [{ equipmentId: 1, status: 'unknown', timeInRangePct: null }] }).summary.avgTimeInRangePct, null);
});

test('forecastSeries: history solid + band + forecast continuing from now, anomalies snapped onto the series', () => {
  const history = [-18.5, -18.1, -17.9].map((v, i) => ({ timestamp: iso(NOW - (2 - i) * 3600e3), temperature: v }));
  const forecast = forecastFromApi({ points: [{ ts: iso(NOW + 900e3), value: -17.5, lower: -18, upper: -17 }, { ts: iso(NOW + 1800e3), value: -17, lower: -18.4, upper: -16.6 }] });
  const anomalies = anomaliesFromApi([{ ts: iso(NOW - 300e3), kind: 'spike', score: 0.9, severity: 'critical' }]);
  const s = forecastSeries({ history, forecast, anomalies, now: NOW });
  assert.equal(s.history.length, 3);
  assert.ok(s.history.every((p, i, a) => i === 0 || a[i - 1].x < p.x), 'sorted ascending');
  assert.equal(s.forecast[0].x, history[2] ? NOW : NOW, 'forecast line is anchored on the last real reading so there is no gap');
  assert.equal(s.forecast.length, 3);
  assert.equal(s.lower.length, s.upper.length);
  assert.equal(s.upper[2].y, -16.6);
  assert.equal(s.now, NOW);
  assert.equal(s.anomalies.length, 1);
  assert.equal(s.anomalies[0].y, -17.9, 'snapped onto nearest reading');
  assert.equal(s.hasBand, true);
});

test('forecastSeries: insufficient forecast hides band and forecast, keeps history and anomalies', () => {
  const s = forecastSeries({ history: [{ timestamp: iso(NOW), temperature: 4 }], forecast: forecastFromApi({ insufficientData: true, reason: 'x' }), anomalies: [], now: NOW });
  assert.equal(s.hasBand, false);
  assert.deepEqual(s.forecast, []);
  assert.deepEqual(s.upper, []);
  assert.equal(s.history.length, 1);
  assert.equal(forecastSeries({ history: [], forecast: null, anomalies: [], now: NOW }).history.length, 0);
});

// ---- demo endpoints ----
const get = async (adapter, url) => (await adapter({ url, method: 'get' })).data;

test('demo: forecast continues the series with widening bands; unit 9 is insufficient', async () => {
  const a = createDemoAdapter();
  const f = await get(a, '/api/v1/analytics/equipments/1/forecast?horizonHours=24&confidence=0.9');
  assert.equal(f.insufficientData, false);
  assert.equal(f.points.length, 96, '24 h every 15 min');
  const w = i => f.points[i].upper - f.points[i].lower;
  assert.ok(w(95) > w(0), 'band widens with the horizon');
  assert.ok(f.points.every(p => p.lower <= p.value && p.value <= p.upper));
  assert.ok(Date.parse(f.points[0].ts) > Date.now() - 1000);
  assert.equal(f.model.kind.length > 0, true);
  const g = await get(a, '/api/v1/analytics/equipments/9/forecast');
  assert.equal(g.insufficientData, true);
  assert.deepEqual(g.points, []);
  assert.ok(g.reason);
  await assert.rejects(() => get(a, '/api/v1/analytics/equipments/1/forecast?horizonHours=99'), e => e.response.status === 400);
});

test('demo: anomalies are consistent with the drifting unit 1; healthy unit 4 has none; newest first', async () => {
  const a = createDemoAdapter();
  const r = await get(a, '/api/v1/analytics/equipments/1/anomalies?days=7');
  const items = anomaliesFromApi(r);
  const kinds = new Set(items.map(i => i.kind));
  assert.ok(kinds.has('drift') && kinds.has('spike') && kinds.has('door_open'));
  assert.ok(items.some(i => i.severity === 'critical'));
  assert.ok(items.every((x, i, arr) => i === 0 || arr[i - 1].ts >= x.ts));
  const healthy = await get(a, '/api/v1/analytics/equipments/4/anomalies?days=7');
  assert.deepEqual(anomaliesFromApi(healthy), []);
});

test('demo: risk is high for unit 1, low for healthy units, insufficient for unit 9, rule_based for unit 8', async () => {
  const a = createDemoAdapter();
  const r1 = riskFromApi(await get(a, '/api/v1/analytics/equipments/1/maintenance-forecast'));
  assert.ok(r1.riskScore >= 0.75);
  assert.ok(['high', 'critical'].includes(r1.level));
  assert.ok(r1.topFactors.length >= 2 && r1.recommendedAction);
  const r4 = riskFromApi(await get(a, '/api/v1/analytics/equipments/4/maintenance-forecast'));
  assert.ok(r4.riskScore < 0.25);
  assert.equal(r4.level, 'low');
  assert.equal(riskFromApi(await get(a, '/api/v1/analytics/equipments/9/maintenance-forecast')).insufficientData, true);
  assert.equal(riskFromApi(await get(a, '/api/v1/analytics/equipments/8/maintenance-forecast')).model.kind, 'rule_based');
});

test('demo: overview carries timeInRangePct, readingsCount, nullable temperature and unknown status', async () => {
  const a = createDemoAdapter();
  const o = overviewFromApi(await get(a, '/api/v1/analytics/equipments/overview'));
  const u1 = o.equipments.find(e => e.equipmentId === 1);
  const u9 = o.equipments.find(e => e.equipmentId === 9);
  const u4 = o.equipments.find(e => e.equipmentId === 4);
  assert.ok(u1.timeInRangePct < 80 && u4.timeInRangePct > 90, 'the drifting unit spends less time in range than a healthy one');
  assert.equal(u9.status, 'unknown');
  assert.equal(u9.lastTemperature, null);
  assert.equal(u9.timeInRangePct, null);
  assert.ok(o.summary.unknownCount >= 1);
  assert.ok(o.summary.avgTimeInRangePct > 0 && o.summary.avgTimeInRangePct < 100);
  assert.ok(o.summary.totalReadings > 0);
});

// ---- small shared helpers ----
import { formatRelative } from '../shared/format.js';
import { badgeMeta } from '../shared/badge-tokens.js';

test('formatRelative: minutes / hours / days, locale aware, bad input empty', () => {
  const now = new Date(NOW);
  assert.equal(formatRelative(NOW - 5 * 60e3, 'es', now), 'hace 5 min');
  assert.equal(formatRelative(NOW - 3 * 3600e3, 'es', now), 'hace 3 h');
  assert.equal(formatRelative(NOW - 2 * 86400e3, 'en', now), '2 days ago');
  assert.equal(formatRelative(NOW - 10e3, 'es', now), 'ahora');
  assert.equal(formatRelative('nope', 'es', now), '');
});

test('temperature badge knows the unknown status (neutral, own label)', () => {
  assert.deepEqual(badgeMeta('temperature', 'unknown'), { key: 'badge.temperature.unknown', severity: 'neutral' });
});
