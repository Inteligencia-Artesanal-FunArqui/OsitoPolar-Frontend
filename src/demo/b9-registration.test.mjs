import test from 'node:test';
import assert from 'node:assert/strict';
import {
  registrationCheckoutPayload, checkoutOutcome, completeRegistrationPayload, completeRegistrationOutcome, readSessionId
} from '../iam/services/registration.mapper.js';
import {
  validateAccount, validatePassword, passwordStrength, DRAFT_FIELDS, saveDraft, loadDraft, clearDraft,
  completionKey, saveDone, loadDone, createOnce, draftIsComplete
} from '../iam/services/registration.flow.js';
import { anonymousOnlyRedirect } from '../router/role-guard.js';

const memory = () => { const v = new Map(); return { getItem: k => v.get(k) ?? null, setItem: (k, x) => v.set(k, String(x)), removeItem: k => v.delete(k), dump: () => [...v.entries()] }; };
const owner = { accountType: 'Owner', planId: 2, firstName: 'Ana', lastName: 'Quispe', email: 'ana@example.com', street: 'Av. Sol', number: '12', city: 'Lima', postalCode: '15001', country: 'Peru', companyName: '', taxId: '', terms: true };
const provider = { ...owner, accountType: 'Provider', planId: 5, companyName: 'Frio Sur', taxId: '20512345678' };

// ---------- mapper ----------
test('checkout payload: numeric plan, userType, frontend return urls without a query on success', () => {
  assert.deepEqual(registrationCheckoutPayload({ planId: '4', userType: 'provider', origin: 'http://localhost:5173/' }), {
    planId: 4, userType: 'Provider', successUrl: 'http://localhost:5173/sign-up/complete', cancelUrl: 'http://localhost:5173/sign-up?canceled=1'
  });
  assert.equal(registrationCheckoutPayload({ planId: 1, userType: 'Owner', origin: 'https://app.x' }).userType, 'Owner');
});

test('checkout outcome: only an http(s) url is a checkout; session id and price are optional extras', () => {
  assert.deepEqual(checkoutOutcome({ checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_1', sessionId: 'cs_1', planName: 'Basic', amount: 18.99 }),
    { kind: 'checkout', url: 'https://checkout.stripe.com/c/pay/cs_1', sessionId: 'cs_1', planName: 'Basic', amount: 18.99 });
  assert.equal(checkoutOutcome({ checkoutUrl: 'javascript:alert(1)' }).kind, 'invalid');
  assert.equal(checkoutOutcome({}).kind, 'invalid');
  assert.equal(checkoutOutcome(null).kind, 'invalid');
});

test('complete payload: backend field names, email doubles as username, password only when given, no empty provider fields for owners', () => {
  const p = completeRegistrationPayload({ sessionId: ' cs_1 ', account: owner, password: 'Pw12345!' });
  assert.deepEqual(p, { sessionId: 'cs_1', username: 'ana@example.com', firstName: 'Ana', lastName: 'Quispe', email: 'ana@example.com',
    street: 'Av. Sol', number: '12', city: 'Lima', postalCode: '15001', country: 'Peru', password: 'Pw12345!' });
  const q = completeRegistrationPayload({ sessionId: 'cs_2', account: { ...provider, email: ' Frio@Sur.PE ' } });
  assert.equal(q.companyName, 'Frio Sur'); assert.equal(q.taxId, '20512345678'); assert.equal(q.username, 'frio@sur.pe'); assert.equal('password' in q, false);
});

test('complete outcome: token = session, created = sign in, generated password is surfaced as temporary, junk = invalid', () => {
  assert.deepEqual(completeRegistrationOutcome({ token: 't', id: 3, username: 'a', userType: 'Owner' }), { kind: 'session', session: { token: 't', id: 3, username: 'a', userType: 'Owner' } });
  assert.deepEqual(completeRegistrationOutcome({ success: true, userId: 7, username: 'a@b.c', userType: 'Provider', email: 'a@b.c', generatedPassword: 'Xy!123' }),
    { kind: 'created', username: 'a@b.c', userType: 'Provider', temporaryPassword: 'Xy!123' });
  assert.deepEqual(completeRegistrationOutcome({ success: true, username: 'a' }), { kind: 'created', username: 'a', userType: '', temporaryPassword: '' });
  assert.equal(completeRegistrationOutcome({ success: false }).kind, 'invalid');
  assert.equal(completeRegistrationOutcome(undefined).kind, 'invalid');
});

test('readSessionId: first non-empty string, bounded, no markup', () => {
  assert.equal(readSessionId(' cs_test_a1B2 '), 'cs_test_a1B2');
  assert.equal(readSessionId(['cs_1', 'cs_2']), 'cs_1');
  assert.equal(readSessionId(''), '');
  assert.equal(readSessionId(undefined), '');
  assert.equal(readSessionId('<script>'), '');
  assert.equal(readSessionId('a'.repeat(300)), '');
});

// ---------- validation ----------
test('validateAccount: complete owner and provider are valid', () => {
  assert.deepEqual(validateAccount(owner), {});
  assert.deepEqual(validateAccount(provider), {});
});

test('validateAccount: names the failing fields, provider-only fields only for providers', () => {
  const errors = validateAccount({ ...owner, firstName: ' ', email: 'nope', planId: null, terms: false, city: '' });
  assert.deepEqual(Object.keys(errors).sort(), ['city', 'email', 'firstName', 'planId', 'terms']);
  assert.equal(errors.email, 'email'); assert.equal(errors.firstName, 'required'); assert.equal(errors.terms, 'terms'); assert.equal(errors.planId, 'plan');
  assert.deepEqual(Object.keys(validateAccount({ ...provider, companyName: '', taxId: 'x' })).sort(), ['companyName', 'taxId']);
  assert.equal(validateAccount({ ...owner, accountType: 'Admin' }).accountType, 'accountType');
});

test('validatePassword: length, letter + digit, confirmation', () => {
  assert.deepEqual(validatePassword('Abcdef12', 'Abcdef12'), {});
  assert.equal(validatePassword('Ab1', 'Ab1').password, 'short');
  assert.equal(validatePassword('abcdefgh', 'abcdefgh').password, 'mix');
  assert.equal(validatePassword('12345678', '12345678').password, 'mix');
  assert.equal(validatePassword('Abcdef12', 'Abcdef13').confirm, 'mismatch');
  assert.equal(validatePassword('', '').password, 'required');
});

test('passwordStrength: monotonic levels with a hint of what is missing', () => {
  const lv = pw => passwordStrength(pw).level;
  assert.equal(lv(''), 'empty'); assert.equal(lv('abc'), 'weak'); assert.equal(lv('abcdefgh'), 'weak');
  assert.equal(lv('Abcdef12'), 'fair'); assert.equal(lv('Abcdefgh12345'), 'good'); assert.equal(lv('Abcdefgh12345!x'), 'strong');
  assert.deepEqual(passwordStrength('abc').missing.sort(), ['digit', 'length', 'upper']);
});

// ---------- draft: sessionStorage without secrets ----------
test('draft keeps only whitelisted fields and never a password', () => {
  const s = memory();
  saveDraft(s, { ...owner, password: 'Secret123', confirm: 'Secret123', confirmPassword: 'Secret123', token: 'x' });
  const dump = JSON.stringify(s.dump());
  assert.equal(/secret|token/i.test(dump), false);
  assert.deepEqual(loadDraft(s), owner);
  assert.ok(DRAFT_FIELDS.every(f => !/pass|secret|token/i.test(f)));
  clearDraft(s); assert.equal(loadDraft(s), null);
});

test('draft survives broken storage and corrupted json', () => {
  assert.equal(loadDraft(null), null);
  assert.doesNotThrow(() => saveDraft(null, owner));
  assert.doesNotThrow(() => saveDraft({ setItem() { throw new Error('blocked'); } }, owner));
  const s = memory(); s.setItem('op-signup-draft', '{nope'); assert.equal(loadDraft(s), null);
  s.setItem('op-signup-draft', '[1]'); assert.equal(loadDraft(s), null);
});

test('draftIsComplete: valid draft + known plan', () => {
  assert.equal(draftIsComplete(owner), true);
  assert.equal(draftIsComplete({ ...owner, email: '' }), false);
  assert.equal(draftIsComplete(null), false);
});

test('completion key is stable per session id, distinct across sessions', () => {
  const s = memory();
  const a = completionKey(s, 'cs_1'); assert.equal(completionKey(s, 'cs_1'), a); assert.notEqual(completionKey(s, 'cs_2'), a);
  assert.match(a, /^[\w-]{16,}$/);
  assert.match(completionKey(null, 'cs_1'), /^[\w-]{16,}$/); // no storage: still a key
});

test('done marker remembers who was created, never a password', () => {
  const s = memory();
  saveDone(s, 'cs_1', { username: 'a@b.c', userType: 'Owner', temporaryPassword: 'Leak1!' });
  assert.deepEqual(loadDone(s, 'cs_1'), { username: 'a@b.c', userType: 'Owner' });
  assert.equal(loadDone(s, 'cs_2'), null);
  assert.equal(/Leak1/.test(JSON.stringify(s.dump())), false);
});

// ---------- once guard ----------
test('createOnce: concurrent callers share one run, success is remembered, failure can retry', async () => {
  const once = createOnce();
  let calls = 0;
  const work = async () => { calls++; await new Promise(r => setTimeout(r, 5)); return 'ok'; };
  const [a, b] = await Promise.all([once('k', work), once('k', work)]);
  assert.deepEqual([a, b, calls], ['ok', 'ok', 1]);
  assert.equal(await once('k', work), 'ok'); assert.equal(calls, 1);
  let tries = 0;
  const flaky = async () => { if (++tries === 1) throw new Error('boom'); return 'fine'; };
  await assert.rejects(once('f', flaky), /boom/);
  assert.equal(await once('f', flaky), 'fine'); assert.equal(tries, 2);
});

// ---------- router ----------
test('anonymous-only pages send signed-in users home, leave visitors alone', () => {
  assert.equal(anonymousOnlyRedirect('sign-up', false, null), null);
  assert.deepEqual(anonymousOnlyRedirect('sign-up', true, 'Owner'), { name: 'dashboard' });
  assert.deepEqual(anonymousOnlyRedirect('sign-up-complete', true, 'Technician'), { name: 'technician-today' });
  assert.equal(anonymousOnlyRedirect('contact', true, 'Owner'), null);
});

test('validateAccount can skip plan and terms (paid but draft lost: only the account data is missing)', () => {
  const lost = { ...owner, planId: undefined, terms: false };
  assert.deepEqual(Object.keys(validateAccount(lost)).sort(), ['planId', 'terms']);
  assert.deepEqual(validateAccount(lost, { plan: false, terms: false }), {});
});
