import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoAdapter } from './mock-api.mjs';

const storage = () => { const v = new Map(); return { getItem: k => v.get(k) || null, setItem: (k, x) => v.set(k, x), removeItem: k => v.delete(k) }; };
const login = { username: 'pedro@demo.local', password: 'Demo123!' };
const rig = () => {
  const api = createDemoAdapter({ storage: storage() });
  const call = (method, url, data, token) => api({ method, url, data, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { call };
};

test('demo accounts sign in without 2FA until they enable it', async () => {
  const { call } = rig();
  const r = await call('post', '/authentication/sign-in', login);
  assert.ok(r.data.token);
  const status = await call('get', '/authentication/2fa-status', undefined, r.data.token);
  assert.deepEqual(status.data, { username: 'pedro@demo.local', twoFactorEnabled: false, twoFactorConfigured: false });
});

test('2fa-status and management endpoints need a session', async () => {
  const { call } = rig();
  await assert.rejects(call('get', '/authentication/2fa-status'), e => e.response.status === 401);
  await assert.rejects(call('post', '/authentication/initiate-2fa', { username: 'x' }), e => e.response.status === 401);
});

test('initiate + enable (wrong then right code), then sign-in asks for the code, verify returns the session', async () => {
  const { call } = rig();
  const { data: s } = await call('post', '/authentication/sign-in', login);
  const setup = (await call('post', '/authentication/initiate-2fa', { username: 'pedro@demo.local' }, s.token)).data;
  assert.match(setup.manualEntryKey, /^[A-Z2-7]{4}( [A-Z2-7]{4})+$/);
  assert.equal(typeof setup.qrCodeDataUrl, 'string');
  await assert.rejects(call('post', '/authentication/enable-2fa', { username: 'pedro@demo.local', code: '000000' }, s.token), e => e.response.status === 400);
  await call('post', '/authentication/enable-2fa', { username: 'pedro@demo.local', code: '123456' }, s.token);
  assert.equal((await call('get', '/authentication/2fa-status', undefined, s.token)).data.twoFactorEnabled, true);

  const again = (await call('post', '/authentication/sign-in', login)).data;
  assert.equal(again.token, undefined);
  assert.equal(again.requires2FA, true);
  assert.ok(again.challengeToken);
  const done = await call('post', '/authentication/verify-2fa', { username: again.username, code: '123456', challengeToken: again.challengeToken });
  assert.ok(done.data.token);
  assert.equal(done.data.userType, 'Owner');
});

test('five wrong codes lock verify-2fa with 429 + Retry-After; a correct code is refused while locked', async () => {
  const { call } = rig();
  const { data: s } = await call('post', '/authentication/sign-in', login);
  await call('post', '/authentication/enable-2fa', { username: login.username, code: '123456' }, s.token).catch(() => {});
  await call('post', '/authentication/initiate-2fa', { username: login.username }, s.token);
  await call('post', '/authentication/enable-2fa', { username: login.username, code: '123456' }, s.token);
  const { challengeToken } = (await call('post', '/authentication/sign-in', login)).data;
  for (let i = 0; i < 5; i++) await assert.rejects(call('post', '/authentication/verify-2fa', { username: login.username, code: '999999', challengeToken }), e => e.response.status === 400);
  await assert.rejects(call('post', '/authentication/verify-2fa', { username: login.username, code: '123456', challengeToken }), e => e.response.status === 429 && e.response.headers['retry-after'] === '600');
});

test('disable turns 2FA off and sign-in returns a session again; other users are refused', async () => {
  const { call } = rig();
  const { data: s } = await call('post', '/authentication/sign-in', login);
  await call('post', '/authentication/initiate-2fa', { username: login.username }, s.token);
  await call('post', '/authentication/enable-2fa', { username: login.username, code: '123456' }, s.token);
  await assert.rejects(call('post', '/authentication/disable-2fa', { username: 'lucia@demo.local', code: '123456' }, s.token), e => e.response.status === 403);
  await assert.rejects(call('post', '/authentication/disable-2fa', { username: login.username, code: '000000' }, s.token), e => e.response.status === 400, 'wrong code keeps 2FA on');
  await assert.rejects(call('post', '/authentication/disable-2fa', { username: login.username }, s.token), e => e.response.status === 400, 'a code is required');
  assert.equal((await call('get', '/authentication/2fa-status', undefined, s.token)).data.twoFactorEnabled, true);
  await call('post', '/authentication/disable-2fa', { username: login.username, code: '123456' }, s.token);
  assert.ok((await call('post', '/authentication/sign-in', login)).data.token);
});

test('verify-2fa needs the challenge issued for that user and never turns 2FA on by itself', async () => {
  const { call } = rig();
  const { data: s } = await call('post', '/authentication/sign-in', login);
  // account never set 2FA up: a correct code alone must not mint a session nor enable anything
  await assert.rejects(call('post', '/authentication/verify-2fa', { username: login.username, code: '123456', challengeToken: 'demo-challenge-1' }), e => e.response.status === 401);
  assert.equal((await call('get', '/authentication/2fa-status', undefined, s.token)).data.twoFactorEnabled, false);
  assert.ok((await call('post', '/authentication/sign-in', login)).data.token, 'sign-in still returns a plain session');

  await call('post', '/authentication/initiate-2fa', { username: login.username }, s.token);
  await call('post', '/authentication/enable-2fa', { username: login.username, code: '123456' }, s.token);
  const { challengeToken } = (await call('post', '/authentication/sign-in', login)).data;
  await assert.rejects(call('post', '/authentication/verify-2fa', { username: login.username, code: '123456' }), e => e.response.status === 401, 'challenge is required');
  await assert.rejects(call('post', '/authentication/verify-2fa', { username: login.username, code: '123456', challengeToken: 'demo-challenge-999' }), e => e.response.status === 401, 'challenge of another user');
  assert.ok((await call('post', '/authentication/verify-2fa', { username: login.username, code: '123456', challengeToken })).data.token);
});
