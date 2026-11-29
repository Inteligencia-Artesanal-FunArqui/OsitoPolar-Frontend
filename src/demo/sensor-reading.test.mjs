import test from 'node:test';
import assert from 'node:assert/strict';
import { reading } from '../equipment/services/sensor-reading.js';

test('missing, null or non-numeric temperature is "no reading", never 0', () => {
  for (const bad of [undefined, null, '', 'abc', NaN, Infinity]) {
    const r = reading({ currentTemperature: bad, optimalTemperatureMin: -20, optimalTemperatureMax: -16 });
    assert.equal(r.hasReading, false, String(bad));
    assert.equal(r.value, null);
  }
  assert.equal(reading(null).hasReading, false);
  assert.equal(reading(undefined).hasReading, false);
});

test('a real 0 °C reading is still a reading', () => {
  const r = reading({ currentTemperature: 0, optimalTemperatureMin: -5, optimalTemperatureMax: 5 });
  assert.equal(r.hasReading, true);
  assert.equal(r.value, 0);
});

test('range pads the optimal window and contains the value; fill is clamped 0..100', () => {
  const r = reading({ currentTemperature: '-18', optimalTemperatureMin: -20, optimalTemperatureMax: -16 });
  assert.equal(r.value, -18);
  assert.deepEqual(r.range, { min: -25, max: -11 });
  assert.equal(r.fillPct, 50);
  const hot = reading({ currentTemperature: 30, optimalTemperatureMin: -20, optimalTemperatureMax: -16 });
  assert.ok(hot.range.max >= 35);
  assert.ok(hot.fillPct >= 0 && hot.fillPct <= 100);
});

test('missing optimal bounds fall back to the reading itself', () => {
  const r = reading({ currentTemperature: 4 });
  assert.deepEqual(r.range, { min: -1, max: 9 });
});
