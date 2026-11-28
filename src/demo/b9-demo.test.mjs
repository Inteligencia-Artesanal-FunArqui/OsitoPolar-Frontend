import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoAdapter } from './mock-api.mjs';
import { registrationCheckoutPayload, completeRegistrationPayload, completeRegistrationOutcome, checkoutOutcome, readSessionId } from '../iam/services/registration.mapper.js';

const storage = () => { const v = new Map(); return { getItem: k => v.get(k) || null, setItem: (k, x) => v.set(k, x), removeItem: k => v.delete(k) }; };
const rig = () => {
  const api = createDemoAdapter({ storage: storage() });
  const call = (method, url, data, token) => api({ method, url, data, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const fails = async (promise, status) => assert.rejects(promise, e => e.response?.status === status);
  return { call, fails };
};
const account = { accountType: 'Owner', planId: 2, firstName: 'Ana', lastName: 'Quispe', email: 'ana@example.com', street: 'Av. Sol', number: '12', city: 'Lima', postalCode: '15001', country: 'Peru', terms: true };
const origin = 'http://localhost:5176';

async function pay(call, userType, planId) {
  const { data } = await call('post', '/authentication/create-registration-checkout', registrationCheckoutPayload({ planId, userType, origin }));
  const out = checkoutOutcome(data);
  assert.equal(out.kind, 'checkout');
  return { out, sessionId: readSessionId(new URL(out.url).searchParams.get('session_id')) };
}

test('demo checkout points straight back to the frontend return page with a session id', async () => {
  const { call } = rig();
  const { out, sessionId } = await pay(call, 'Owner', 2);
  const url = new URL(out.url);
  assert.equal(url.origin + url.pathname, `${origin}/sign-up/complete`);
  assert.match(sessionId, /^demo_cs_/);
  assert.equal(out.planName, 'Standard (Snow Bear)'); assert.equal(out.amount, 35.13);
});

test('demo checkout rejects plan/type mismatches and unknown plans like the backend', async () => {
  const { call, fails } = rig();
  const base = registrationCheckoutPayload({ planId: 2, userType: 'Provider', origin });
  await fails(call('post', '/authentication/create-registration-checkout', base), 400);
  await fails(call('post', '/authentication/create-registration-checkout', { ...base, planId: 5, userType: 'Owner' }), 400);
  await fails(call('post', '/authentication/create-registration-checkout', { ...base, planId: 99 }), 400);
  await fails(call('post', '/authentication/create-registration-checkout', { ...base, successUrl: '' }), 400);
});

test('complete-registration creates the owner, is idempotent per session, and the account signs in with 2FA setup', async () => {
  const { call, fails } = rig();
  const { sessionId } = await pay(call, 'Owner', 2);
  const body = completeRegistrationPayload({ sessionId, account, password: 'Abcdef12' });
  const first = (await call('post', '/authentication/complete-registration', body)).data;
  assert.deepEqual(completeRegistrationOutcome(first), { kind: 'created', username: 'ana@example.com', userType: 'Owner', temporaryPassword: '' });
  const again = (await call('post', '/authentication/complete-registration', body)).data;
  assert.deepEqual(again, first);

  await fails(call('post', '/authentication/sign-in', { username: 'ana@example.com', password: 'nope' }), 401);
  await fails(call('post', '/authentication/sign-in', { username: 'ana@example.com', password: 'Demo123!' }), 401);
  const step = (await call('post', '/authentication/sign-in', { username: 'ana@example.com', password: 'Abcdef12' })).data;
  assert.equal(step.requiresTwoFactorSetup, true); assert.ok(step.challengeToken); assert.equal(step.token, undefined);
  await fails(call('post', '/authentication/verify-2fa', { username: 'ana@example.com', code: '000000', challengeToken: step.challengeToken }), 400);
  const session = (await call('post', '/authentication/verify-2fa', { username: 'ana@example.com', code: '123456', challengeToken: step.challengeToken })).data;
  assert.equal(session.userType, 'Owner'); assert.equal(session.planId, 2); assert.equal(session.maxUnits, 12); assert.ok(session.token);
  // later sign-ins ask for the code, like any account with 2FA on
  const next = (await call('post', '/authentication/sign-in', { username: 'ANA@example.com', password: 'Abcdef12' })).data;
  assert.equal(next.requires2FA, true);
  const me = (await call('get', `/users/${session.id}`, undefined, session.token)).data;
  assert.equal(me.ownerProfile.plan.id, 2); assert.equal(me.twoFactorEnabled, true);
});

test('provider registration keeps company and tax id, and a provider plan', async () => {
  const { call } = rig();
  const { sessionId } = await pay(call, 'Provider', 5);
  const provider = { ...account, accountType: 'Provider', planId: 5, email: 'frio@sur.pe', companyName: 'Frio Sur', taxId: '20512345678' };
  await call('post', '/authentication/complete-registration', completeRegistrationPayload({ sessionId, account: provider, password: 'Abcdef12' }));
  const step = (await call('post', '/authentication/sign-in', { username: 'frio@sur.pe', password: 'Abcdef12' })).data;
  const session = (await call('post', '/authentication/verify-2fa', { username: 'frio@sur.pe', code: '123456', challengeToken: step.challengeToken })).data;
  assert.equal(session.userType, 'Provider'); assert.equal(session.companyName, 'Frio Sur'); assert.equal(session.maxClients, 30);
  const me = (await call('get', `/users/${session.id}`, undefined, session.token)).data;
  assert.equal(me.providerProfile.taxId, '20512345678');
});

test('without a password the demo generates one, like the backend', async () => {
  const { call } = rig();
  const { sessionId } = await pay(call, 'Owner', 1);
  const out = completeRegistrationOutcome((await call('post', '/authentication/complete-registration', completeRegistrationPayload({ sessionId, account }))).data);
  assert.ok(out.temporaryPassword.length >= 8);
  const step = (await call('post', '/authentication/sign-in', { username: 'ana@example.com', password: out.temporaryPassword })).data;
  assert.equal(step.requiresTwoFactorSetup, true);
});

test('complete-registration refuses unknown sessions, taken usernames and incomplete data', async () => {
  const { call, fails } = rig();
  await fails(call('post', '/authentication/complete-registration', completeRegistrationPayload({ sessionId: 'demo_cs_nope', account, password: 'Abcdef12' })), 400);
  const { sessionId } = await pay(call, 'Owner', 1);
  await fails(call('post', '/authentication/complete-registration', completeRegistrationPayload({ sessionId, account: { ...account, firstName: '' }, password: 'Abcdef12' })), 400);
  await call('post', '/authentication/complete-registration', completeRegistrationPayload({ sessionId, account, password: 'Abcdef12' }));
  const second = await pay(call, 'Owner', 1);
  await fails(call('post', '/authentication/complete-registration', completeRegistrationPayload({ sessionId: second.sessionId, account, password: 'Abcdef12' })), 400);
  const taken = { ...account, email: 'pedro@demo.local' };
  const third = await pay(call, 'Owner', 1);
  await fails(call('post', '/authentication/complete-registration', completeRegistrationPayload({ sessionId: third.sessionId, account: taken, password: 'Abcdef12' })), 400);
});

test('the sign-up alias and real payments stay blocked in demo', async () => {
  const { call, fails } = rig();
  await fails(call('post', '/authentication/sign-up', { username: 'a', password: 'b', planId: 1, userType: 'Owner' }), 403);
  await fails(call('post', '/payments/create-checkout-session', { planId: 3 }), 403);
});
