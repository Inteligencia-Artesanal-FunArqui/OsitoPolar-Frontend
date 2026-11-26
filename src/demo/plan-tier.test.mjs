import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePlanName, planDirection } from '../subscriptions/plan-tier.js';

test('parsePlanName splits "Tier (Mascot)" into tier + subtitle', () => {
  assert.deepEqual(parsePlanName('Standard (Snow Bear)'), { tier: 'Standard', subtitle: 'Snow Bear' });
  assert.deepEqual(parsePlanName('Small Company'), { tier: 'Small Company', subtitle: '' });
  assert.deepEqual(parsePlanName(undefined), { tier: '', subtitle: '' });
});

test('planDirection compares price against the current plan', () => {
  const cur = { id: 2, price: 35 };
  assert.equal(planDirection({ id: 3, price: 67 }, cur), 'up');
  assert.equal(planDirection({ id: 1, price: 19 }, cur), 'down');
  assert.equal(planDirection({ id: 2, price: 35 }, cur), 'current');
  assert.equal(planDirection({ id: 3, price: 67 }, undefined), null);
});
