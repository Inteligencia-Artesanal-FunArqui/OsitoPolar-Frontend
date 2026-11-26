import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shouldShowToast, dismissToast, toastIdFromClose, clearToastHistory, MAX_STICKY, STICKY_TTL_MS } from '../shared/toast-gate.js';
import { missingFields } from '../field-operations/work-order-form.js';
import { requireUserId } from '../shared/user-id.js';

const sticky = (s) => ({ severity: 'error', summary: s, sticky: true });

test('leaked stickies (removed programmatically) expire after the TTL', () => {
  let h = [];
  for (let i = 0; i < MAX_STICKY; i++) h = shouldShowToast(h, sticky(`e${i}`), 1000).history;
  assert.equal(shouldShowToast(h, sticky('new'), 2000).show, false);
  assert.equal(shouldShowToast(h, sticky('new'), 1000 + STICKY_TTL_MS + 1).show, true);
});

test('re-showing the same sticky key after the dedupe window supersedes the stale entry', () => {
  let h = [];
  for (let i = 0; i < MAX_STICKY; i++) h = shouldShowToast(h, sticky(`e${i}`), 1000).history;
  const r = shouldShowToast(h, sticky('e0'), 1000 + 20000);
  assert.equal(r.show, true);
  assert.equal(r.history.filter((x) => x.key.includes('|e0|')).length, 1);
});

test('clearToastHistory frees every slot (removeGroup / removeAllGroups)', () => {
  let h = [];
  for (let i = 0; i < MAX_STICKY; i++) h = shouldShowToast(h, sticky(`e${i}`), 1000).history;
  assert.deepEqual(clearToastHistory(), []);
  assert.equal(shouldShowToast(clearToastHistory(), sticky('x'), 1001).show, true);
});

test('dismiss round-trip: id stamped on message.data.tid is read back from the close event', () => {
  let h = [];
  const ids = [];
  for (let i = 0; i < MAX_STICKY; i++) {
    const v = shouldShowToast(h, sticky(`e${i}`), 1000);
    h = v.history;
    ids.push(v.id);
  }
  assert.equal(shouldShowToast(h, sticky('over'), 1001).show, false);
  // exactly what the wrapper in main.js attaches and PrimeVue hands back on close
  const closeEvent = { message: { severity: 'error', data: { tid: ids[1] } } };
  h = dismissToast(h, toastIdFromClose(closeEvent));
  assert.equal(shouldShowToast(h, sticky('over'), 1002).show, true);
  assert.equal(toastIdFromClose({ message: {} }), null);
  assert.equal(toastIdFromClose(undefined), null);
});

test('missingFields step 2 includes priority and other required fields', () => {
  const full = { equipmentId: 1, serviceType: 'Repair', scheduledDate: '2026-12-01', timeSlot: '08:00 - 10:00', priority: 'high' };
  assert.deepEqual(missingFields(2, full), []);
  assert.deepEqual(missingFields(2, { ...full, priority: '' }), ['priority']);
  assert.deepEqual(missingFields(2, { ...full, priority: null, timeSlot: '' }), ['availableTimeSlot', 'priority']);
});

test('missingFields step 1 and unknown step', () => {
  assert.deepEqual(missingFields(1, { title: 'a', description: '', issueDetails: '' }), ['description', 'issueDetails']);
  assert.deepEqual(missingFields(9, {}), []);
});

test('submit guards: null user id is blocked and every component calls the helper before acting', () => {
  assert.equal(requireUserId({ id: null }).ok, false);
  const sites = {
    'src/equipment/components/equipment-form.component.vue': /if \(!requireUserId\(authService\.getCurrentUser\(\)\)\.ok\) \{[\s\S]{0,200}return;/,
    'src/subscriptions/pages/plans.component.vue': /const \{ ok, userId \} = requireUserId\([\s\S]{0,40}if \(!ok\) \{[\s\S]{0,200}return;/,
    'src/rental/components/rental-pricing-summary.component.vue': /const \{ ok, userId \} = requireUserId\([\s\S]{0,40}if \(!ok\) \{[\s\S]{0,250}return;/
  };
  for (const [file, re] of Object.entries(sites)) {
    assert.match(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'), re, file);
  }
});

test('sign-out clears state before routing to /signed-out in every shell', () => {
  for (const f of ['src/public/components/navbar.component.vue', 'src/technician-portal/components/technician-layout.component.vue', 'src/iam/components/user-info-card.component.vue']) {
    const s = readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
    const out = s.search(/\.signOut\(\)/);
    const push = s.search(/push\(\{ name: 'signed-out'/);
    assert.ok(out > -1 && push > out, f);
  }
});
