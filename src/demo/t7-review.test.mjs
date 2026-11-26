// T7 review fixes: stock rule, checkout reset, mark-all settle, user id resolution.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isInStock } from '../rental/stock.js';
import { freshCheckoutState } from '../rental/checkout-state.js';
import { settleMarkAll, markAllFeedback } from '../notifications/inbox.js';
import { resolveUserId } from '../shared/user-id.js';

test('isInStock: only a finite number <= 0 is out of stock', () => {
  assert.equal(isInStock(5), true);
  assert.equal(isInStock(1), true);
  assert.equal(isInStock(0), false);
  assert.equal(isInStock(-2), false);
  assert.equal(isInStock('0'), false);
  assert.equal(isInStock('3'), true);
  assert.equal(isInStock(undefined), true);
  assert.equal(isInStock(null), true);
  assert.equal(isInStock(''), true);
  assert.equal(isInStock('abc'), true);
  assert.equal(isInStock(NaN), true);
});

test('freshCheckoutState wipes submission and step data', () => {
  const s = freshCheckoutState();
  assert.equal(s.submitted, null);
  assert.equal(s.configurationData, null);
  assert.equal(s.pricingData, null);
  assert.equal(s.equipmentData, null);
  assert.equal(s.error, null);
  assert.notEqual(freshCheckoutState(), s);
});

test('settleMarkAll counts rejected PATCHes and still tries every id', async () => {
  const seen = [];
  const markOne = async (id) => { seen.push(id); if (id % 2 === 0) throw new Error('boom'); return id; };
  const out = await settleMarkAll([1, 2, 3, 4, 5], markOne);
  assert.deepEqual(seen, [1, 2, 3, 4, 5]);
  assert.equal(out.failed, 2);
  assert.equal((await settleMarkAll([], markOne)).failed, 0);
  assert.equal((await settleMarkAll([2, 4], markOne)).failed, 2);
});

test('markAllFeedback maps failed count to toast + inline flag', () => {
  assert.deepEqual(markAllFeedback(0), { severity: 'success', key: 'notifications.allMarked', partial: false });
  assert.deepEqual(markAllFeedback(3), { severity: 'warn', key: 'notifications.markPartial', partial: true, count: 3 });
});

test('resolveUserId never invents an account', () => {
  assert.equal(resolveUserId(null), null);
  assert.equal(resolveUserId({}), null);
  assert.equal(resolveUserId({ id: '' }), null);
  assert.equal(resolveUserId({ id: 0 }), 0);
  assert.equal(resolveUserId({ id: 7 }), 7);
  assert.equal(resolveUserId({ id: 'u-9' }), 'u-9');
});
