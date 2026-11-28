// Paid self-service registration, mirroring BC-IAM: create-registration-checkout (step 1, pay) and
// complete-registration (step 2, create the account). There is no Stripe offline: the "checkout" URL points straight back
// at the frontend return page with a demo session id, so the whole flow can be shown. Idempotent per session.
import { fail, isBlank } from '../core.mjs';
import { subscriptionResources } from '../seed/catalog.mjs';
import { accountByLogin, hashPassword } from '../accounts.mjs';

const plan = id => subscriptionResources().find(p => p.id === id);
const REQUIRED = ['firstName', 'lastName', 'email', 'street', 'number', 'city', 'postalCode', 'country'];

const createCheckout = ({ state, body, now }) => {
  const planId = Number(body.planId);
  const found = plan(planId);
  if (!found) fail(400, 'Invalid plan ID');
  if (body.userType === 'Owner' && planId > 3) fail(400, 'Owner must select an Owner plan (1-3)');
  if (body.userType === 'Provider' && planId < 4) fail(400, 'Provider must select a Provider plan (4-6)');
  if (!['Owner', 'Provider'].includes(body.userType)) fail(400, 'Invalid user type');
  if (isBlank(body.successUrl) || isBlank(body.cancelUrl)) fail(400, 'Failed to create checkout session');
  state.checkouts ??= {};
  const sessionId = `demo_cs_${now.getTime().toString(36)}${Object.keys(state.checkouts).length}`;
  state.checkouts[sessionId] = { planId, userType: body.userType, result: null };
  return { sessionId, checkoutUrl: `${String(body.successUrl).replace(/\/+$/, '')}?session_id=${sessionId}`, planName: found.planName, amount: found.price };
};

const complete = ({ state, body, now }) => {
  const session = state.checkouts?.[String(body.sessionId ?? '').trim()];
  if (!session) fail(400, 'Invalid session ID');
  if (session.result) return session.result; // same session again (refresh / retry): the same answer, no second account
  if (REQUIRED.some(f => isBlank(body[f]))) fail(400, 'Registration failed');
  const provider = session.userType === 'Provider';
  if (provider && (isBlank(body.companyName) || isBlank(body.taxId))) fail(400, 'Registration failed');
  const login = String(body.username || body.email).trim().toLowerCase();
  if (accountByLogin(state, login)) fail(400, 'Username already exists');

  const generated = isBlank(body.password) ? `Demo-${now.getTime().toString(36).slice(-6)}9` : '';
  const found = plan(session.planId);
  state.registered ??= [];
  const n = state.registered.length + 1;
  const base = { id: 1000 + n, login, username: `${body.firstName} ${body.lastName}`.trim(), userType: session.userType, profileId: 100 + n, balance: 0, planId: session.planId,
    email: String(body.email).trim(), memberSince: now.toISOString().slice(0, 10), passwordHash: hashPassword(generated || body.password), custom: true };
  state.registered.push(provider
    ? { ...base, maxClients: found.maxClients, companyName: String(body.companyName).trim(), taxId: String(body.taxId).trim() }
    : { ...base, maxUnits: found.maxEquipment });
  session.result = { success: true, message: 'Registration completed successfully', userId: base.id, username: login, userType: session.userType, email: base.email, ...(generated ? { generatedPassword: generated } : {}) };
  return session.result;
};

export default [
  ['POST', '/authentication/create-registration-checkout', createCheckout],
  ['POST', '/authentication/complete-registration', complete]
];
