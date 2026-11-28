// Pure registration logic: validation, password strength, the sessionStorage draft (never a secret), the
// idempotency key per Stripe session and the run-once guard for complete-registration. Node-testable.
import { newIdempotencyKey } from '../../shared/api-contract.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TAX_ID = /^[0-9A-Za-z-]{8,15}$/;
const TYPES = ['Owner', 'Provider'];
const blank = value => String(value ?? '').trim() === '';

const ADDRESS = ['street', 'number', 'city', 'postalCode', 'country'];
/** Everything the draft may hold. A whitelist, so a password can never slip into storage by accident. */
export const DRAFT_FIELDS = ['accountType', 'planId', 'firstName', 'lastName', 'email', 'companyName', 'taxId', ...ADDRESS, 'terms'];

const DRAFT_KEY = 'op-signup-draft';
const KEY_PREFIX = 'op-signup-key:';
const DONE_PREFIX = 'op-signup-done:';

/**
 * field -> error code ('required' | 'email' | 'plan' | 'taxId' | 'terms' | 'accountType'); {} when valid.
 * `plan`/`terms` can be skipped for the paid-but-draft-lost recovery, where the plan is already known to the backend.
 */
export function validateAccount(form = {}, { plan = true, terms = true } = {}) {
  const errors = {};
  if (!TYPES.includes(form.accountType)) errors.accountType = 'accountType';
  if (plan && (form.planId === null || form.planId === '' || !Number.isInteger(Number(form.planId)) || Number(form.planId) <= 0)) errors.planId = 'plan';
  for (const f of ['firstName', 'lastName']) if (blank(form[f])) errors[f] = 'required';
  if (blank(form.email)) errors.email = 'required'; else if (!EMAIL.test(String(form.email).trim())) errors.email = 'email';
  if (form.accountType === 'Provider') {
    if (blank(form.companyName)) errors.companyName = 'required';
    if (blank(form.taxId)) errors.taxId = 'required'; else if (!TAX_ID.test(String(form.taxId).trim())) errors.taxId = 'taxId';
  }
  for (const f of ADDRESS) if (blank(form[f])) errors[f] = 'required';
  if (terms && form.terms !== true) errors.terms = 'terms';
  return errors;
}

/** password: required | short (<8) | mix (needs a letter and a digit); confirm: mismatch. */
export function validatePassword(password, confirm) {
  const errors = {};
  const pw = String(password ?? '');
  if (!pw) errors.password = 'required';
  else if (pw.length < 8) errors.password = 'short';
  else if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) errors.password = 'mix';
  if (!errors.password && pw !== String(confirm ?? '')) errors.confirm = 'mismatch';
  return errors;
}

/** Advisory meter: level empty|weak|fair|good|strong, `missing` lists what would help (length, upper, digit). */
export function passwordStrength(password) {
  const pw = String(password ?? '');
  if (!pw) return { level: 'empty', score: 0, missing: [] };
  const has = { length: pw.length >= 8, upper: /[a-z]/.test(pw) && /[A-Z]/.test(pw), digit: /\d/.test(pw), symbol: /[^A-Za-z0-9]/.test(pw) };
  const long = pw.length >= 12;
  const score = [has.length, has.upper, has.digit, has.symbol, long].filter(Boolean).length;
  const level = !has.length || score <= 2 && !(has.upper && has.digit) ? 'weak' : score <= 3 ? 'fair' : score === 4 ? 'good' : 'strong';
  return { level, score, missing: ['length', 'upper', 'digit'].filter(k => !has[k]) };
}

/** Returns storage only if usable (private modes / blocked storage throw on access). */
const safe = (storage, fn) => { try { return storage ? fn(storage) : null; } catch { return null; } };

export function saveDraft(storage, form) {
  const draft = {};
  for (const f of DRAFT_FIELDS) if (form?.[f] !== undefined) draft[f] = form[f];
  safe(storage, s => s.setItem(DRAFT_KEY, JSON.stringify(draft)));
}

export function loadDraft(storage) {
  const raw = safe(storage, s => s.getItem(DRAFT_KEY));
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    return Object.fromEntries(DRAFT_FIELDS.filter(f => f in data).map(f => [f, data[f]]));
  } catch { return null; }
}

export const clearDraft = storage => { safe(storage, s => s.removeItem(DRAFT_KEY)); };

/** A draft is usable for complete-registration when every account field validates. */
export const draftIsComplete = draft => !!draft && Object.keys(validateAccount(draft)).length === 0;

/** One Idempotency-Key per Stripe session, kept across refreshes, so a retried complete-registration replays instead of duplicating. */
export function completionKey(storage, sessionId) {
  const existing = safe(storage, s => s.getItem(KEY_PREFIX + sessionId));
  if (existing) return existing;
  const key = newIdempotencyKey();
  safe(storage, s => s.setItem(KEY_PREFIX + sessionId, key));
  return key;
}

/** What a refresh needs to show success again without a second call. Only who was created, never a secret. */
export function saveDone(storage, sessionId, { username, userType }) {
  safe(storage, s => s.setItem(DONE_PREFIX + sessionId, JSON.stringify({ username: String(username ?? ''), userType: String(userType ?? '') })));
}
export function loadDone(storage, sessionId) {
  try { const v = JSON.parse(safe(storage, s => s.getItem(DONE_PREFIX + sessionId)) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; }
}

/** Same key = same promise while running and after success; a failure is forgotten so the user can retry. */
export function createOnce() {
  const runs = new Map();
  return (key, fn) => {
    if (!runs.has(key)) {
      const run = Promise.resolve().then(fn);
      runs.set(key, run);
      run.catch(() => { if (runs.get(key) === run) runs.delete(key); });
    }
    return runs.get(key);
  };
}
