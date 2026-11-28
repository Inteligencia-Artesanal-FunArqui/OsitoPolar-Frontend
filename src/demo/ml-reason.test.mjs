// Backend ML `reason` strings are English diagnostics: they must map to i18n keys (es/en) with a generic fallback.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mlReasonKey } from '../analytics/services/ml.mapper.js';

const ES = JSON.parse(readFileSync(new URL('../locales/es.json', import.meta.url), 'utf8'));
const EN = JSON.parse(readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'));
const get = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);

const CASES = [
  ['no recent telemetry', 'noRecentTelemetry'],
  ['not enough recent telemetry', 'notEnoughRecentTelemetry'],
  ['empty window', 'noData'],
  ['no data in window', 'noData'],
  ['no recent data (series ended before the window end)', 'noRecentTelemetry'],
  ['only 120 contiguous points (need 192)', 'insufficientHistory'],
  ['need at least 192 points', 'insufficientHistory'],
  ['insufficient data', 'insufficientHistory'],
  ['model not trained', 'modelNotTrained'],
  ['no_recent_telemetry', 'noRecentTelemetry'],
  ['  No Recent Telemetry ', 'noRecentTelemetry']
];

for (const [reason, key] of CASES) {
  test(`reason "${reason}" -> ml.reason.${key}`, () => assert.equal(mlReasonKey(reason), `ml.reason.${key}`));
}

test('unknown / empty reasons give no key (caller shows the generic fallback)', () => {
  assert.equal(mlReasonKey('some brand new backend reason'), null);
  assert.equal(mlReasonKey(''), null);
  assert.equal(mlReasonKey(null), null);
  assert.equal(mlReasonKey(undefined), null);
});

test('every mapped key exists in es and en', () => {
  for (const key of new Set(CASES.map(([, k]) => `ml.reason.${k}`))) {
    assert.ok(get(ES, key), `es ${key}`);
    assert.ok(get(EN, key), `en ${key}`);
  }
  assert.ok(get(ES, 'ml.reason.generic') && get(EN, 'ml.reason.generic'), 'generic fallback in both locales');
});
