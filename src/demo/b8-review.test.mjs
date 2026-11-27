import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSubmission, problemMessage, sessionAction, refetchOn409, handledGlobally, mergeById, createLatest
} from '../shared/api-contract.js';

const problem = (status, title = '', detail = '') => ({ response: { status, headers: {}, data: { title, detail } } });

test('sessionAction: 409 on a write refetches only when the request opted in', () => {
  const plain = { method: 'put', url: '/technicians/3' };
  assert.equal(sessionAction(problem(409), plain), null, 'form saves handle their own conflict');
  assert.equal(sessionAction(problem(409), { method: 'patch', url: '/technician/me/work-orders/1' }), null);
  assert.equal(sessionAction(problem(409), { method: 'put', url: '/workOrders/1/status', ...refetchOn409() }), 'refetch');
  assert.equal(sessionAction(problem(409), { method: 'post', url: '/x', ...refetchOn409() }), null, 'POST never refetches');
});

test('sessionAction: no dead checkout branch (402 is handled by the caller)', () => {
  assert.equal(sessionAction(problem(402), { method: 'post', url: '/x' }), null);
});

test('handledGlobally: callers skip their own toast only when the shell already showed one', () => {
  const opted = { ...problem(409), config: { method: 'put', url: '/x', ...refetchOn409() } };
  assert.equal(handledGlobally(opted), true);
  assert.equal(handledGlobally({ ...problem(409), config: { method: 'put', url: '/x' } }), false);
  assert.equal(handledGlobally(problem(500)), false);
});

test('problemMessage: 429 without Retry-After has no raw placeholder', () => {
  const t = (key, params) => key === 'errors.http.429' ? `wait ${params?.seconds}s` : key;
  const msg = problemMessage(problem(429), t);
  assert.ok(!/undefined|\{seconds\}/.test(msg), msg);
  assert.equal(msg, 'errors.http.429Generic');
  assert.equal(problemMessage({ response: { status: 429, headers: { 'retry-after': '7' }, data: {} } }, t), 'wait 7s');
});

test('createSubmission: key is bound to the payload, stable on identical retries', () => {
  const s = createSubmission();
  const a = s.key({ equipmentId: 1, months: 3 });
  assert.equal(s.key({ months: 3, equipmentId: 1 }), a, 'same payload, different key order, same key');
  const b = s.key({ equipmentId: 1, months: 6 });
  assert.notEqual(b, a, 'changed payload rotates the key');
  assert.equal(s.key({ equipmentId: 1, months: 6 }), b);
  s.done();
  assert.notEqual(s.key({ equipmentId: 1, months: 6 }), b, 'done() rotates');
  const plain = createSubmission();
  assert.equal(plain.key(), plain.key(), 'no payload keeps the legacy behaviour');
});

test('mergeById appends only unseen rows', () => {
  const out = mergeById([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 3 }, { id: 3 }]);
  assert.deepEqual(out.map(r => r.id), [1, 2, 3]);
  assert.deepEqual(mergeById([], [{ id: '1' }, { id: 1 }]).length, 1, 'string and number ids collide');
});

test('createLatest: only the newest request may apply its result', () => {
  const l = createLatest();
  const first = l.next(); const second = l.next();
  assert.equal(first.isCurrent(), false);
  assert.equal(second.isCurrent(), true);
});

import { unreadStillPending } from '../notifications/inbox.js';
test('unreadStillPending: success means zero, failure reports what is really still unread', () => {
  assert.equal(unreadStillPending(true, 5), 0);
  assert.equal(unreadStillPending(false, 4), 4);
  assert.equal(unreadStillPending(false, 0), 1, 'a rejected call with nothing visible unread still counts as one failure');
});
