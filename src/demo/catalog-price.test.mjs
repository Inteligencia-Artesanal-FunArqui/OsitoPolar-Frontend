import test from 'node:test';
import assert from 'node:assert/strict';
import { plans, providerPlans, subscriptionResources } from './seed/catalog.mjs';
import { createDemoAdapter } from './mock-api.mjs';
import { registrationCheckoutPayload, checkoutOutcome } from '../iam/services/registration.mapper.js';

const BASE = 89;
const EXTRA = 29;
const INCLUDED = 3;
const forEquipment = n => BASE + EXTRA * Math.max(0, n - INCLUDED);

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const api = () => {
  const adapter = createDemoAdapter({ storage: memory() });
  const call = (method, url, data) => adapter({ method, url, data });
  return { call, get: url => call('get', url).then(r => r.data) };
};

test('TB2 formula: 89 for 3 units plus 29 per extra unit', () => {
  assert.equal(forEquipment(3), 89);
  assert.equal(forEquipment(6), 176);
  assert.equal(forEquipment(12), 350);
  assert.equal(forEquipment(24), 698);
});

test('seeded owner and provider catalogs follow the TB2 amounts and keep limits', () => {
  assert.deepEqual(plans.map(p => [p.id, p.price, p.maxEquipment]), [
    [1, 176, 6], [2, 350, 12], [3, 698, 24]
  ]);
  assert.deepEqual(providerPlans.map(p => [p.id, p.price, p.maxClients]), [
    [1, 89, 10], [2, 178, 30], [3, 356, null]
  ]);
});

test('GET /subscriptions splits catalog like the real backend and checkout uses those amounts', async () => {
  const { get, call } = api();
  const owner = await get('/subscriptions?userType=user');
  const provider = await get('/subscriptions?userType=provider');
  assert.deepEqual(owner.map(p => [p.id, p.price, p.maxEquipment]), [[1, 176, 6], [2, 350, 12], [3, 698, 24]]);
  assert.deepEqual(provider.map(p => [p.id, p.price, p.maxClients]), [[4, 89, 10], [5, 178, 30], [6, 356, null]]);

  const origin = 'http://localhost:4174';
  const small = checkoutOutcome((await call('post', '/authentication/create-registration-checkout',
    registrationCheckoutPayload({ planId: 4, userType: 'Provider', origin }))).data);
  const medium = checkoutOutcome((await call('post', '/authentication/create-registration-checkout',
    registrationCheckoutPayload({ planId: 5, userType: 'Provider', origin }))).data);
  assert.equal(small.amount, 89);
  assert.equal(small.planName, 'Small Company');
  assert.equal(medium.amount, 178);
  assert.equal(medium.planName, 'Medium Company');

  const signedIn = (await call('post', '/authentication/sign-in', { username: 'tecnofrio@demo.local', password: 'Demo123!' })).data;
  assert.equal(signedIn.userType, 'Provider');
  assert.equal(signedIn.planId, 5);
  const current = subscriptionResources().find(p => p.id === signedIn.planId);
  assert.equal(current.price, 178);
  assert.equal(current.maxClients, 30);
});
