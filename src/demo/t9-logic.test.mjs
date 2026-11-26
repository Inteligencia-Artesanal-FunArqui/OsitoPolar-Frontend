import test from 'node:test';
import assert from 'node:assert/strict';
import { requireUserId } from '../shared/user-id.js';
import { shouldShowToast, MAX_STICKY, DEDUPE_MS } from '../shared/toast-gate.js';
import { rollbackChecklistItem } from '../technician-portal/checklist.js';
import { roleRedirect, signedOutRedirect } from '../router/role-guard.js';

test('requireUserId blocks submit when signed out (equipment, plans, rental share it)', () => {
  for (const user of [null, undefined, {}, { id: '' }]) {
    const r = requireUserId(user);
    assert.equal(r.ok, false);
    assert.equal(r.userId, null);
  }
});

test('requireUserId lets a signed-in user through, id 0 included', () => {
  assert.deepEqual(requireUserId({ id: 7 }), { ok: true, userId: 7 });
  assert.equal(requireUserId({ id: 0 }).ok, true);
});

test('shouldShowToast dedupes identical summary+detail within the window', () => {
  const msg = { severity: 'success', summary: 'Saved', detail: 'x' };
  const first = shouldShowToast([], msg, 1000);
  assert.equal(first.show, true);
  const again = shouldShowToast(first.history, msg, 1000 + DEDUPE_MS - 1);
  assert.equal(again.show, false);
  const later = shouldShowToast(first.history, msg, 1000 + DEDUPE_MS + 1);
  assert.equal(later.show, true);
});

test('shouldShowToast caps visible sticky toasts', () => {
  let history = [];
  for (let i = 0; i < MAX_STICKY; i++) {
    const r = shouldShowToast(history, { severity: 'error', summary: `e${i}`, sticky: true }, 1000 + i);
    assert.equal(r.show, true);
    history = r.history;
  }
  const over = shouldShowToast(history, { severity: 'error', summary: 'extra', sticky: true }, 2000);
  assert.equal(over.show, false);
  // non-sticky success is never capped by the sticky limit
  assert.equal(shouldShowToast(history, { severity: 'success', summary: 'ok' }, 2000).show, true);
});

test('shouldShowToast frees a sticky slot once the toast is dismissed', () => {
  let history = [];
  for (let i = 0; i < MAX_STICKY; i++) history = shouldShowToast(history, { severity: 'warn', summary: `w${i}`, sticky: true }, 1000).history;
  const cleared = history.map((h) => ({ ...h, dismissed: true }));
  assert.equal(shouldShowToast(cleared, { severity: 'warn', summary: 'new', sticky: true }, 1000).show, true);
});

test('rollbackChecklistItem restores the previous done flag locally', () => {
  const item = { id: 1, done: true };
  rollbackChecklistItem(item, false);
  assert.equal(item.done, false);
  assert.doesNotThrow(() => rollbackChecklistItem(null, true));
});

test('signedOutRedirect sends authenticated users home, anonymous stay', () => {
  assert.equal(signedOutRedirect(false, 'Owner'), null);
  assert.deepEqual(signedOutRedirect(true, 'Owner'), { name: 'dashboard' });
  assert.deepEqual(signedOutRedirect(true, 'Provider'), { name: 'dashboard' });
  assert.deepEqual(signedOutRedirect(true, 'Technician'), { name: 'technician-today' });
});

test('roleRedirect still unaffected', () => {
  assert.equal(roleRedirect('Owner', { name: 'dashboard', meta: { requiresAuth: true } }), null);
});
