import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPlanPrice, CATALOG_CURRENCY } from '../shared/format.js';

test('catalog prices render in soles, like the backend charges them', () => {
  assert.equal(CATALOG_CURRENCY, 'PEN');
  assert.match(formatPlanPrice(176, 'es'), /^S\/\s?176\.00$/);
  assert.match(formatPlanPrice(89, 'en'), /PEN|S\//);
  assert.ok(!formatPlanPrice(350, 'es').includes('$'));
});

test('missing price renders as an empty string, not "S/ NaN"', () => {
  assert.equal(formatPlanPrice(null, 'es'), '');
  assert.equal(formatPlanPrice(undefined, 'en'), '');
});
