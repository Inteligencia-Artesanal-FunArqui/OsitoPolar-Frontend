// B3b: the demo adapter serves the SAME canonical paths/shapes the frontend now calls on the real backend.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoAdapter } from './mock-api.mjs';
import { totalCount } from '../shared/api-contract.js';
import { serviceRequestListParams } from '../service/services/service-request.mapper.js';
import { workOrderListParams, WORK_ORDERS_PATH } from '../field-operations/services/work-order.mapper.js';
import { RENTAL_PATHS, rentalRequestToApi, checkoutRedirectOf, myRentalsFromApi } from '../rental/services/rental.mapper.js';
import { readingOutcome } from '../equipment/services/equipment.mapper.js';
import { WORK_ORDER_TRANSITIONS } from '../shared/status-transitions.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const make = () => {
  const api = createDemoAdapter({ storage: memory() });
  const call = (method, url, data, params) => api({ method, url, data, params });
  const fails = (p, status) => assert.rejects(p, e => e.response?.status === status, `expected ${status}`);
  return { call, fails };
};

test('lists answer X-Total-Count and honour page/pageSize', async () => {
  const { call } = make();
  const all = await call('get', '/service-requests');
  const total = totalCount(all.headers);
  assert.equal(total, all.data.length);
  const first = await call('get', '/service-requests', undefined, serviceRequestListParams({ page: 1, pageSize: 3 }));
  assert.equal(first.data.length, 3);
  assert.equal(totalCount(first.headers), total, 'the header keeps the full size');
  const second = await call('get', '/service-requests', undefined, serviceRequestListParams({ page: 2, pageSize: 3 }));
  assert.ok(second.data.every(r => !first.data.some(f => f.id === r.id)));
  const status = await call('get', '/service-requests', undefined, serviceRequestListParams({ status: 'InProgress' }));
  assert.ok(status.data.length > 0 && status.data.every(r => r.status === 'in_progress'));
});

test('work orders: canonical /work-orders with filters and paging', async () => {
  const { call } = make();
  const res = await call('get', WORK_ORDERS_PATH, undefined, workOrderListParams({ assignedTechnicianId: 2, pageSize: 2 }));
  assert.equal(res.data.length, 2);
  assert.ok(totalCount(res.headers) >= 6);
  assert.ok(res.data.every(w => w.assignedTechnicianId === 2));
  assert.equal((await call('get', `${WORK_ORDERS_PATH}/${res.data[0].id}`)).data.id, res.data[0].id);
  // every status the demo serves is a key of the backend transition table
  const everything = (await call('get', WORK_ORDERS_PATH, undefined, { pageSize: 200 })).data;
  assert.ok(everything.every(w => w.status in WORK_ORDER_TRANSITIONS), 'snake_case statuses only');
});

test('notifications: caller-scoped list, one read-all call, unread-count', async () => {
  const { call } = make();
  const list = (await call('get', '/notifications', undefined, { page: 1, pageSize: 50 })).data;
  assert.ok(list.some(n => n.status === 'unread'));
  assert.ok((await call('get', '/notifications/unread-count')).data.unreadCount > 0);
  await call('patch', '/notifications/read-all');
  assert.equal((await call('get', '/notifications/unread-count')).data.unreadCount, 0);
});

test('readings POST answers 202 accepted without an id', async () => {
  const { call } = make();
  const res = await call('post', '/equipments/2/readings', { type: 'temperature', value: 4.4, unit: 'celsius', status: 'normal' });
  assert.equal(res.status, 202);
  assert.deepEqual(readingOutcome(res), { accepted: true, persisted: false, id: null });
});

test('rental: canonical catalog, pricing, pay-first request and "mine"', async () => {
  const { call, fails } = make();
  const catalog = (await call('get', RENTAL_PATHS.catalog, undefined, { isAvailable: true })).data;
  assert.ok(catalog.length > 0);
  const id = catalog[0].id;
  assert.equal((await call('get', `${RENTAL_PATHS.catalog}/${id}`)).data.id, id);
  await fails(call('get', `${RENTAL_PATHS.catalog}/999`), 404);
  const pricing = (await call('get', RENTAL_PATHS.pricing, undefined, { rentalEquipmentId: id })).data;
  assert.ok(Array.isArray(pricing) && pricing[0].baseMonthlyPrice > 0);
  assert.deepEqual((await call('get', RENTAL_PATHS.mine)).data, []);
  const stock = catalog[0].stock;
  const body = rentalRequestToApi({ equipmentId: id, months: 6, successUrl: 'http://x/ok', cancelUrl: 'http://x/no' }, { demoExtras: { quantity: 1, deliveryAddress: 'Av. Larco 1100', preferredStartDate: '2026-12-15T00:00:00.000Z' } });
  const res = await call('post', RENTAL_PATHS.request, body);
  assert.deepEqual(checkoutRedirectOf(res.data), { redirect: null, simulated: true });
  assert.equal((await call('get', `${RENTAL_PATHS.catalog}/${id}`)).data.stock, stock - 1);
  const mine = myRentalsFromApi((await call('get', RENTAL_PATHS.mine)).data);
  assert.equal(mine.length, 1); assert.equal(mine[0].status, 'active');
  await fails(call('post', RENTAL_PATHS.request, { equipmentId: 999, months: 6 }), 400);
});

test('demo still blocks payments, plan changes and sign-up with 403', async () => {
  const { call, fails } = make();
  await fails(call('post', '/subscriptions/upgrade', { planId: 3 }), 403);
  await fails(call('post', '/payments/create-checkout-session', { planId: 3 }), 403);
  await fails(call('post', '/authentication/sign-up', { username: 'a', password: 'b', planId: 1, userType: 'Owner' }), 403);
});

test('GET /contact mirrors the backend shape', async () => {
  const { call } = make();
  const c = (await call('get', '/contact')).data;
  for (const k of ['company', 'product', 'email', 'phone', 'address', 'hours']) assert.equal(typeof c[k], 'string', k);
  assert.ok(Array.isArray(c.social) && c.social.every(s => s.name && s.url));
});
