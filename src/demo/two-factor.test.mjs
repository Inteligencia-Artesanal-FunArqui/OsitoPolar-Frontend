import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifySignIn, normalizeCode, isCompleteCode, verifyPayload, setupInfo, groupSecret, statusInfo,
  failureKind, otpauthUri, remainingSeconds, formatWait, initialFlow, reduceFlow, canSubmit
} from '../iam/services/two-factor.flow.js';
import { sessionAction } from '../shared/api-contract.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

test('classifySignIn tells session, verify, setup and unknown payloads apart', () => {
  assert.deepEqual(classifySignIn({ id: 1, username: 'a', token: 't' }).kind, 'session');
  assert.deepEqual(classifySignIn({ requires2FA: true, username: 'a@b.c', challengeToken: 'c.h' }), { kind: 'verify', username: 'a@b.c', challengeToken: 'c.h' });
  const setup = classifySignIn({ requiresTwoFactorSetup: true, username: 'a@b.c', challengeToken: 'c.h', qrCodeDataUrl: PNG, manualEntryKey: 'abcd efgh' });
  assert.equal(setup.kind, 'setup');
  assert.equal(setup.challengeToken, 'c.h');
  assert.equal(setup.qrCodeDataUrl, PNG);
  assert.equal(setup.manualKey, 'ABCD EFGH');
  assert.equal(classifySignIn({}).kind, 'unknown');
  assert.equal(classifySignIn(null).kind, 'unknown');
  // a token always wins over stray flags
  assert.equal(classifySignIn({ token: 't', requires2FA: true }).kind, 'session');
});

test('verify tolerates a missing challengeToken (backend default RequireChallenge=false)', () => {
  assert.equal(classifySignIn({ requires2FA: true, username: 'u' }).challengeToken, '');
});

test('normalizeCode keeps up to 6 digits from typed or pasted text', () => {
  assert.equal(normalizeCode('123 456'), '123456');
  assert.equal(normalizeCode('12-34-56-78'), '123456');
  assert.equal(normalizeCode(' 9a8b7 '), '987');
  assert.equal(normalizeCode(null), '');
  assert.equal(isCompleteCode('123456'), true);
  assert.equal(isCompleteCode('12345'), false);
});

test('verifyPayload sends the challenge only when there is one', () => {
  assert.deepEqual(verifyPayload({ username: ' u ', code: '123 456', challengeToken: 'c' }), { username: 'u', code: '123456', challengeToken: 'c' });
  assert.deepEqual(verifyPayload({ username: 'u', code: '123456', challengeToken: '' }), { username: 'u', code: '123456' });
});

test('setupInfo only trusts a PNG data URL and groups the manual key', () => {
  assert.equal(setupInfo({ qrCodeDataUrl: PNG, manualEntryKey: 'JBSWY3DPEHPK3PXP' }).qrCodeDataUrl, PNG);
  assert.equal(setupInfo({ qrCodeDataUrl: 'https://evil.example/x.png' }).qrCodeDataUrl, '');
  assert.equal(setupInfo({ qrCodeDataUrl: 'data:text/html;base64,AAAA' }).qrCodeDataUrl, '');
  assert.equal(setupInfo({ manualEntryKey: 'JBSWY3DPEHPK3PXP' }).manualKey, 'JBSW Y3DP EHPK 3PXP');
  assert.equal(setupInfo({ manualEntryKey: 'JBSW Y3DP' }).rawKey, 'JBSWY3DP');
  assert.deepEqual(setupInfo(undefined), { qrCodeDataUrl: '', manualKey: '', rawKey: '' });
});

test('groupSecret groups by four and strips separators', () => {
  assert.equal(groupSecret('jbsw-y3dp ehpk'), 'JBSW Y3DP EHPK');
  assert.equal(groupSecret(''), '');
});

test('statusInfo maps the 2fa-status resource', () => {
  assert.deepEqual(statusInfo({ username: 'u', twoFactorEnabled: true, twoFactorConfigured: true }), { enabled: true, configured: true });
  assert.deepEqual(statusInfo({}), { enabled: false, configured: false });
});

test('failureKind classifies verify errors', () => {
  assert.deepEqual(failureKind({ status: 400 }), { kind: 'invalid' });
  assert.deepEqual(failureKind({ status: 429, retryAfter: 600 }), { kind: 'locked', retryAfter: 600 });
  assert.deepEqual(failureKind({ status: 429 }), { kind: 'locked', retryAfter: 60 });
  assert.deepEqual(failureKind({ status: 401 }), { kind: 'expired' });
  assert.deepEqual(failureKind({ status: 0 }), { kind: 'network' });
  assert.deepEqual(failureKind({ status: 503 }), { kind: 'server' });
  assert.deepEqual(failureKind({ status: 418 }), { kind: 'other' });
});

test('countdown helpers', () => {
  assert.equal(remainingSeconds(10_500, 10_000), 1);
  assert.equal(remainingSeconds(10_000, 10_000), 0);
  assert.equal(remainingSeconds(5_000, 10_000), 0);
  assert.equal(remainingSeconds(0, 10_000), 0);
  assert.equal(formatWait(600), '10:00');
  assert.equal(formatWait(65), '1:05');
  assert.equal(formatWait(0), '0:00');
  assert.equal(formatWait(-3), '0:00');
});

test('flow: credentials -> verify -> back resets everything', () => {
  let s = initialFlow();
  assert.equal(s.step, 'credentials');
  s = reduceFlow(s, { type: 'signin', outcome: classifySignIn({ requires2FA: true, username: 'u', challengeToken: 'c' }) });
  assert.equal(s.step, 'verify');
  assert.equal(s.challengeToken, 'c');
  s = reduceFlow(s, { type: 'fail', failure: { kind: 'invalid' }, now: 0 });
  assert.equal(s.error, 'invalid');
  assert.equal(s.step, 'verify');
  s = reduceFlow(s, { type: 'back' });
  assert.deepEqual(s, initialFlow());
});

test('flow: setup step carries the QR and key; success finishes', () => {
  let s = reduceFlow(initialFlow(), { type: 'signin', outcome: classifySignIn({ requiresTwoFactorSetup: true, username: 'u', challengeToken: 'c', qrCodeDataUrl: PNG, manualEntryKey: 'JBSWY3DP' }) });
  assert.equal(s.step, 'setup');
  assert.equal(s.setup.qrCodeDataUrl, PNG);
  s = reduceFlow(s, { type: 'ok' });
  assert.equal(s.step, 'done');
  assert.equal(s.error, null);
});

test('flow: lock-out sets a deadline; expired challenge returns to step 1 with the reason', () => {
  let s = reduceFlow(initialFlow(), { type: 'signin', outcome: { kind: 'verify', username: 'u', challengeToken: 'c' } });
  s = reduceFlow(s, { type: 'fail', failure: { kind: 'locked', retryAfter: 600 }, now: 1_000 });
  assert.equal(s.error, 'locked');
  assert.equal(s.lockedUntil, 601_000);
  assert.equal(canSubmit(s, '123456', 2_000, false), false);
  assert.equal(canSubmit(s, '123456', 601_000, false), true);
  const e = reduceFlow(s, { type: 'fail', failure: { kind: 'expired' }, now: 5 });
  assert.equal(e.step, 'credentials');
  assert.equal(e.error, 'expired');
  assert.equal(e.lockedUntil, 0);
});

test('canSubmit needs six digits and no request in flight', () => {
  const s = reduceFlow(initialFlow(), { type: 'signin', outcome: { kind: 'verify', username: 'u', challengeToken: '' } });
  assert.equal(canSubmit(s, '12345', 0, false), false);
  assert.equal(canSubmit(s, '123456', 0, true), false);
  assert.equal(canSubmit(s, '123456', 0, false), true);
});

test('interceptor does not sign the user out or toast on code-step failures', () => {
  const cfg = { method: 'post', url: '/authentication/verify-2fa' };
  assert.equal(sessionAction({ response: { status: 401 } }, cfg), null);
  assert.equal(sessionAction({ response: { status: 429 } }, cfg), null);
  assert.equal(sessionAction({ response: { status: 401 } }, { method: 'post', url: '/authentication/enable-2fa' }), 'sign-out');
  assert.equal(sessionAction({ response: { status: 429 } }, { method: 'get', url: '/equipments' }), 'retry-after');
});

test('otpauthUri rebuilds the provisioning link the backend QR encodes, or nothing without a key', () => {
  assert.equal(otpauthUri('a b@c.d', 'JBSWY3DP'), 'otpauth://totp/OsitoPolar:a%20b%40c.d?secret=JBSWY3DP&issuer=OsitoPolar');
  assert.equal(otpauthUri('u', ''), '');
  assert.equal(otpauthUri('u', 'bad key!'), '');
});
