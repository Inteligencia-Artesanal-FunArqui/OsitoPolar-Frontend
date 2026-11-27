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

import { forecastSeries, settleUnitMl } from '../analytics/services/ml.mapper.js';
const T0 = Date.parse('2026-11-01T12:00:00Z');
const iso = ms => new Date(ms).toISOString();

test('settleUnitMl: each ML part degrades to null on its own', async () => {
  const boom = () => Promise.reject(new Error('503'));
  const out = await settleUnitMl({ forecast: () => Promise.resolve({ points: [] }), anomalies: boom, risk: () => Promise.resolve({ riskScore: 0.2 }) });
  assert.deepEqual(out, { forecast: { points: [] }, anomalies: null, risk: { riskScore: 0.2 } });
  assert.deepEqual(await settleUnitMl({ forecast: boom, anomalies: boom, risk: boom }), { forecast: null, anomalies: null, risk: null });
});

test('forecastSeries: anomaly markers outside the history window are not snapped onto it', () => {
  const history = [0, 1, 2].map(i => ({ timestamp: iso(T0 - (2 - i) * 3600e3), temperature: -18 + i }));
  const inside = { ts: T0 - 3600e3, kind: 'spike', score: 0.9, severity: 'critical', id: 'in' };
  const tooOld = { ts: T0 - 48 * 3600e3, kind: 'drift', score: 0.5, severity: 'warning', id: 'old' };
  const s = forecastSeries({ history, forecast: null, anomalies: [inside, tooOld], now: T0 });
  assert.deepEqual(s.anomalies.map(m => m.anomaly.id), ['in']);
});

test('sessionAction: only verify-2fa handles its 429 inline; sign-in / sign-up 429 still show the Retry-After toast', () => {
  assert.equal(sessionAction(problem(429), { method: 'post', url: '/authentication/verify-2fa' }), null);
  assert.equal(sessionAction(problem(429), { method: 'post', url: '/authentication/sign-in' }), 'retry-after');
  assert.equal(sessionAction(problem(429), { method: 'post', url: '/authentication/sign-up' }), 'retry-after');
  assert.equal(sessionAction(problem(401), { method: 'post', url: '/authentication/sign-in' }), null, 'wrong password is not an expired session');
  assert.equal(sessionAction(problem(401), { method: 'post', url: '/authentication/verify-2fa' }), null);
});

import { reduceFlow, initialFlow, failureFromError, canSubmit } from '../iam/services/two-factor.flow.js';
test('reduceFlow attempt clears the previous error so an identical wrong code re-triggers the field reset', () => {
  let s = { ...initialFlow(), step: 'verify', username: 'u', challengeToken: 'c' };
  s = reduceFlow(s, { type: 'fail', failure: { kind: 'invalid' }, now: 0 });
  assert.equal(s.error, 'invalid');
  const next = reduceFlow(s, { type: 'attempt' });
  assert.equal(next.error, null);
  assert.equal(next.step, 'verify');
  const locked = reduceFlow({ ...s, lockedUntil: 99 }, { type: 'attempt' });
  assert.equal(locked.lockedUntil, 99, 'a lock-out survives the reset');
});

test('failureFromError reads Retry-After from the response headers (plain or Headers-like) with a fallback', () => {
  assert.deepEqual(failureFromError({ response: { status: 429, headers: { 'Retry-After': '90' } } }), { kind: 'locked', retryAfter: 90 });
  assert.deepEqual(failureFromError({ response: { status: 429, headers: { get: n => (n === 'retry-after' ? '45' : undefined) } } }), { kind: 'locked', retryAfter: 45 });
  assert.deepEqual(failureFromError({ response: { status: 429, headers: {} } }), { kind: 'locked', retryAfter: 60 });
  assert.deepEqual(failureFromError({ response: { status: 400 } }), { kind: 'invalid' });
  assert.deepEqual(failureFromError({ message: 'Network Error' }), { kind: 'network' });
});

test('canSubmit is the single submit gate: complete code, not busy, not locked', () => {
  const state = { lockedUntil: 5000 };
  assert.equal(canSubmit(state, '123456', 1000, false), false, 'locked');
  assert.equal(canSubmit(state, '123456', 6000, false), true);
});
