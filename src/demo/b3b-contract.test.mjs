// B3b: pure request/response mappers + shared contract helpers, tested against backend-shaped fixtures
// (snake_case statuses, X-Total-Count paging header, application/problem+json errors).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newIdempotencyKey, idempotencyConfig, createSubmission, totalCount, pageParams, hasMore, parseProblem, problemKind, problemMessage, sessionAction
} from '../shared/api-contract.js';
import { WORK_ORDER_TRANSITIONS, SERVICE_REQUEST_TRANSITIONS, canTransition, nextStatuses, normalizeStatus } from '../shared/status-transitions.js';
import { capabilitiesFor } from '../shared/capabilities.js';
import { serviceRequestListParams, serviceRequestFromApi } from '../service/services/service-request.mapper.js';
import { workOrderListParams, workOrderFromApi, WORK_ORDERS_PATH } from '../field-operations/services/work-order.mapper.js';
import { notificationFromApi, notificationListParams } from '../notifications/services/notification.mapper.js';
import { rentalCatalogParams, rentalRequestToApi, checkoutRedirectOf, myRentalsFromApi, RENTAL_PATHS } from '../rental/services/rental.mapper.js';
import { upgradeOutcome, checkoutSessionPayload } from '../subscriptions/services/subscription.mapper.js';
import { signUpPayload, signUpOutcome } from '../iam/services/auth.mapper.js';
import { readingOutcome } from '../equipment/services/equipment.mapper.js';
import { checklistPatch, technicianPortalPaths } from '../technician-portal/services/portal.mapper.js';
import { contactFromApi } from '../public/contact.mapper.js';

// ---- fixtures copied from the backend resource shapes ----
const problem = (status, title, detail, extra = {}) => ({ response: { status, headers: {}, data: { type: 'about:blank', title, status, detail, ...extra } } });
const SR = { id: 7, orderNumber: 'SR-2026-007', title: 'Fan noise', description: 'Loud fan', clientId: 3, companyId: 2, equipmentId: 11, status: 'in_progress', priority: 'high', urgency: 'urgent', serviceType: 'PreventiveMaintenance', assignedTechnicianId: 4, customerFeedbackRating: null };
const WO = { id: 21, orderNumber: 'WO-2026-021', status: 'on_hold', assignedTechnicianId: 4, equipmentId: 11, serviceRequestId: 7, priority: 'high', serviceType: 'Repair' };
const NOTIF = { id: 5, title: 'Alert', message: 'Too warm', description: 'Too warm', type: 'alert', severity: 'high', equipmentId: 11, serviceRequestId: null, isRead: false, status: 'unread', timestamp: '2026-11-01T10:00:00Z' };

test('idempotency: one key per submission attempt, reused on retry, rotated after success', () => {
  const k = newIdempotencyKey();
  assert.match(k, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(newIdempotencyKey(), k);
  assert.deepEqual(idempotencyConfig('abc'), { headers: { 'Idempotency-Key': 'abc' } });
  const sub = createSubmission();
  const first = sub.key();
  assert.equal(sub.key(), first, 'retry of the same submission reuses the key');
  sub.done();
  assert.notEqual(sub.key(), first, 'a new submission gets a fresh key');
});

test('paging: X-Total-Count header, page params and load-more', () => {
  assert.equal(totalCount({ 'x-total-count': '120' }, 3), 120);
  assert.equal(totalCount({ 'X-Total-Count': '7' }, 3), 7);
  assert.equal(totalCount({}, 3), 3, 'falls back to the loaded length');
  assert.equal(totalCount(undefined, 0), 0);
  assert.deepEqual(pageParams(), { page: 1, pageSize: 50 });
  assert.deepEqual(pageParams(2, 500), { page: 2, pageSize: 200 });
  assert.deepEqual(pageParams(0, 0), { page: 1, pageSize: 50 });
  assert.equal(hasMore(50, 120), true);
  assert.equal(hasMore(120, 120), false);
});

test('problem+json: title/detail/status, legacy message, retry-after', () => {
  const p = parseProblem(problem(409, 'Invalid status transition', 'Cannot go from created to in_progress'));
  assert.deepEqual({ status: p.status, title: p.title, detail: p.detail }, { status: 409, title: 'Invalid status transition', detail: 'Cannot go from created to in_progress' });
  assert.equal(parseProblem({ response: { status: 400, data: { message: 'legacy' } } }).detail, 'legacy');
  assert.equal(parseProblem({ response: { status: 429, headers: { 'retry-after': '30' }, data: {} } }).retryAfter, 30);
  assert.equal(parseProblem({ message: 'Network Error' }).status, 0);
  for (const s of [400, 401, 402, 403, 404, 409, 422, 429]) assert.equal(problemKind(s), String(s));
  assert.equal(problemKind(503), 'server');
  assert.equal(problemKind(0), 'network');
});

test('problem messages: es/en keys per status, detail wins for 400/409/422, retry-after interpolated', () => {
  const t = (key, params) => `${key}${params ? JSON.stringify(params) : ''}`;
  assert.equal(problemMessage(problem(404, 'Not found', 'x'), t), 'errors.http.404');
  assert.equal(problemMessage(problem(403, 'Forbidden', 'x'), t), 'errors.http.403');
  assert.equal(problemMessage(problem(409, 'Conflict', 'Closed order'), t), 'Closed order');
  assert.equal(problemMessage(problem(422, 'Unprocessable', 'Bad range'), t), 'Bad range');
  assert.equal(problemMessage(problem(400, 'Validation failed', 'Name is required'), t), 'Name is required');
  assert.equal(problemMessage(problem(400, 'Validation failed'), t), 'Validation failed');
  assert.equal(problemMessage({ response: { status: 429, headers: { 'retry-after': '12' }, data: {} } }, t), 'errors.http.429{"seconds":12}');
  assert.equal(problemMessage(problem(402, 'Payment required', 'Upgrade needs checkout'), t), 'errors.http.402');
  assert.equal(problemMessage({ message: 'Network Error' }, t), 'errors.http.network');
});

test('session actions: 401 signs out, 409 on writes refetches, 429 waits, 402 goes to checkout', () => {
  assert.equal(sessionAction(problem(401, 'Unauthorized'), { method: 'get', url: '/equipments' }), 'sign-out');
  assert.equal(sessionAction(problem(401, 'Unauthorized'), { method: 'post', url: '/authentication/sign-in' }), null, 'wrong password is not an expired session');
  assert.equal(sessionAction(problem(409, 'Conflict'), { method: 'put', url: '/work-orders/1/status' }), 'refetch');
  assert.equal(sessionAction(problem(409, 'Conflict'), { method: 'patch', url: '/technician/me/work-orders/1' }), 'refetch');
  assert.equal(sessionAction(problem(409, 'Conflict'), { method: 'post', url: '/service-requests' }), null);
  assert.equal(sessionAction(problem(429, 'Too many'), { method: 'get', url: '/x' }), 'retry-after');
  assert.equal(sessionAction(problem(402, 'Payment required'), { method: 'post', url: '/subscriptions/upgrade' }), 'checkout');
  assert.equal(sessionAction(problem(404, 'Not found'), { method: 'get', url: '/x' }), null);
});

test('status transitions mirror the backend tables (snake_case)', () => {
  assert.deepEqual(WORK_ORDER_TRANSITIONS.created, ['assigned', 'cancelled']);
  assert.deepEqual(WORK_ORDER_TRANSITIONS.assigned, ['in_progress', 'on_hold', 'resolved', 'cancelled']);
  assert.deepEqual(WORK_ORDER_TRANSITIONS.in_progress, ['on_hold', 'resolved', 'completed', 'cancelled']);
  assert.deepEqual(WORK_ORDER_TRANSITIONS.on_hold, ['in_progress', 'cancelled']);
  assert.deepEqual(WORK_ORDER_TRANSITIONS.resolved, ['completed']);
  assert.deepEqual(WORK_ORDER_TRANSITIONS.completed, []);
  assert.deepEqual(SERVICE_REQUEST_TRANSITIONS.pending, ['accepted', 'rejected', 'cancelled']);
  assert.deepEqual(SERVICE_REQUEST_TRANSITIONS.accepted, ['in_progress', 'resolved', 'cancelled']);
  assert.deepEqual(SERVICE_REQUEST_TRANSITIONS.in_progress, ['resolved', 'cancelled']);
  assert.equal(canTransition('workOrder', 'created', 'in_progress'), false, 'must assign first');
  assert.equal(canTransition('workOrder', 'Assigned', 'InProgress'), true, 'PascalCase input is normalised');
  assert.equal(canTransition('workOrder', 'on_hold', 'completed'), false);
  assert.equal(canTransition('serviceRequest', 'pending', 'in_progress'), false);
  assert.deepEqual(nextStatuses('serviceRequest', 'accepted'), ['in_progress', 'resolved', 'cancelled']);
  assert.deepEqual(nextStatuses('workOrder', 'nope'), []);
  assert.equal(normalizeStatus('OnHold'), 'on_hold');
  assert.equal(normalizeStatus('in-progress'), 'in_progress');
});

test('capabilities: GAP features exist only in demo mode', () => {
  const real = capabilitiesFor(false), demo = capabilitiesFor(true);
  for (const k of ['rentalDrafts', 'rentalContracts', 'rentalPayments', 'resolveServiceRequest']) { assert.equal(real[k], false, k); assert.equal(demo[k], true, k); }
  assert.equal(real.rentalCheckout, true);
});

test('service requests: canonical list params, no ignored legacy filters, snake_case status', () => {
  assert.deepEqual(serviceRequestListParams({ status: 'InProgress', equipmentId: 11, page: 2, pageSize: 50, userId: 9, companyId: 3 }), { status: 'in_progress', equipmentId: 11, page: 2, pageSize: 50 });
  assert.deepEqual(serviceRequestListParams({}), { page: 1, pageSize: 50 });
  const sr = serviceRequestFromApi(SR);
  assert.equal(sr.assignedTechnicianId, 4); assert.equal(sr.status, 'in_progress');
  assert.equal(serviceRequestFromApi({ ...SR, assignedTechnicianId: null, technicianId: 6 }).assignedTechnicianId, 6, 'legacy technicianId still read');
  assert.equal(serviceRequestFromApi({ ...SR, status: 'InProgress' }).status, 'in_progress');
});

test('work orders: kebab path, canonical filters, snake_case status', () => {
  assert.equal(WORK_ORDERS_PATH, '/work-orders');
  assert.deepEqual(workOrderListParams({ assignedTechnicianId: 4, status: 'OnHold', page: 1 }), { assignedTechnicianId: 4, status: 'on_hold', page: 1, pageSize: 50 });
  assert.equal(workOrderFromApi(WO).status, 'on_hold');
  assert.equal(workOrderFromApi({ ...WO, status: 'Assigned' }).status, 'assigned');
});

test('notifications: list/read shape, read-all path, isRead/status both ways', () => {
  assert.deepEqual(notificationListParams({ page: 3 }), { page: 3, pageSize: 50 });
  assert.equal(notificationFromApi(NOTIF).status, 'unread');
  assert.equal(notificationFromApi({ ...NOTIF, isRead: true, status: 'read' }).status, 'read');
  assert.equal(notificationFromApi({ ...NOTIF, isRead: true, status: undefined }).status, 'read');
  assert.equal(notificationFromApi({ ...NOTIF, description: undefined }).description, 'Too warm');
});

test('rental: canonical kebab paths, pay-first checkout, mine shape, no ghost params', () => {
  assert.deepEqual(RENTAL_PATHS, { catalog: '/rental-equipment', pricing: '/rental-equipment/pricing', request: '/rental-equipment/request', mine: '/rental-equipment/requests/mine' });
  assert.deepEqual(rentalCatalogParams({ type: 'cold_room', q: 'xk' }), { type: 'cold_room', isAvailable: true, q: 'xk' });
  assert.deepEqual(rentalCatalogParams({}), { isAvailable: true });
  const body = rentalRequestToApi({ equipmentId: '12', months: 6, successUrl: 'https://app/ok', cancelUrl: 'https://app/no' });
  assert.deepEqual(body, { equipmentId: 12, months: 6, successUrl: 'https://app/ok', cancelUrl: 'https://app/no' });
  assert.deepEqual(rentalRequestToApi({ equipmentId: 12, months: 3, successUrl: 's', cancelUrl: 'c' }, { demoExtras: { quantity: 2, deliveryAddress: 'Av. 1' } }), { equipmentId: 12, months: 3, successUrl: 's', cancelUrl: 'c', quantity: 2, deliveryAddress: 'Av. 1' });
  assert.deepEqual(checkoutRedirectOf({ checkoutUrl: 'https://checkout.stripe.com/c/pay_1', sessionId: 'cs_1' }), { redirect: 'https://checkout.stripe.com/c/pay_1', simulated: false });
  assert.deepEqual(checkoutRedirectOf({ checkoutUrl: '#payment-simulation' }), { redirect: null, simulated: true });
  assert.deepEqual(checkoutRedirectOf({}), { redirect: null, simulated: false });
  const mine = myRentalsFromApi([{ id: 12, rentalEquipmentId: 12, userId: 3, status: 'active', equipmentName: 'Cold room', totalMonthlyPrice: 300, startDate: '2026-11-01T00:00:00Z', endDate: null, providerId: 2 }]);
  assert.equal(mine.length, 1); assert.equal(mine[0].status, 'active'); assert.equal(mine[0].rentalEquipmentId, '12'); assert.equal(mine[0].totalMonthlyPrice, 300);
});

test('subscriptions: 402 on upgrade routes to checkout, free plan returns the plan', () => {
  const paid = upgradeOutcome(problem(402, 'Payment required', 'Paid plans need checkout', { checkoutEndpoint: '/api/v1/payments/create-checkout-session' }));
  assert.deepEqual(paid, { kind: 'checkout' });
  assert.deepEqual(upgradeOutcome(problem(409, 'Conflict', 'x')), { kind: 'error' });
  assert.deepEqual(upgradeOutcome({ response: { status: 403, data: { message: 'demo' } } }), { kind: 'error' });
  assert.deepEqual(upgradeOutcome(null, { id: 1, planName: 'Free' }).kind, 'applied');
  assert.deepEqual(checkoutSessionPayload(5, 7, 'https://a/ok', 'https://a/no'), { userId: 5, planId: 7, successUrl: 'https://a/ok', cancelUrl: 'https://a/no' });
});

test('sign-up: paid registration payload and checkout outcome', () => {
  assert.deepEqual(signUpPayload({ username: ' ana ', password: 'Pw1!', planId: '4', userType: 'provider', successUrl: 's', cancelUrl: 'c' }), { username: 'ana', password: 'Pw1!', planId: 4, userType: 'Provider', successUrl: 's', cancelUrl: 'c' });
  assert.equal(signUpPayload({ username: 'a', password: 'b', planId: 1, userType: 'Owner', successUrl: 's', cancelUrl: 'c' }).userType, 'Owner');
  assert.deepEqual(signUpOutcome({ checkoutUrl: 'https://checkout.stripe.com/x', sessionId: 'cs' }), { kind: 'checkout', url: 'https://checkout.stripe.com/x' });
  assert.deepEqual(signUpOutcome({ id: 1 }), { kind: 'created' });
});

test('readings: POST answers 202 accepted without an id', () => {
  assert.deepEqual(readingOutcome({ status: 202, data: { status: 'accepted', persisted: false } }), { accepted: true, persisted: false, id: null });
  assert.deepEqual(readingOutcome({ status: 201, data: { id: 9 } }), { accepted: true, persisted: true, id: 9 });
});

test('technician portal: /technician/me/* paths and numeric checklist ids', () => {
  assert.deepEqual(technicianPortalPaths, { dashboard: '/technician/me/dashboard', workOrders: '/technician/me/work-orders', equipment: '/technician/me/equipment', inventory: '/technician/me/inventory', history: '/technician/me/history' });
  assert.deepEqual(checklistPatch([{ id: '3', label: 'x', done: true }, { id: 4, done: false }, { id: 'c1', done: true }]), [{ id: 3, done: true }, { id: 4, done: false }, { id: 'c1', done: true }]);
});

test('contact: GET /contact shape with social links and safe fallbacks', () => {
  const c = contactFromApi({ company: 'CoolFreeze', product: 'OsitoPolar', email: 'a@b.c', phone: '+51 1', address: 'Lima', hours: 'L-V', social: [{ name: 'LinkedIn', url: 'https://x' }, { name: 'bad', url: 'javascript:alert(1)' }] });
  assert.equal(c.company, 'CoolFreeze'); assert.deepEqual(c.social, [{ name: 'LinkedIn', url: 'https://x' }]);
  assert.deepEqual(contactFromApi(null).social, []);
});
