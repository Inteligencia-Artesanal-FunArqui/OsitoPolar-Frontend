// Wire mapping for paid self-service registration (pure, node-testable). One module owns every request/response
// shape of create-registration-checkout and complete-registration, so a backend adjustment touches only this file.

const USER_TYPES = { owner: 'Owner', provider: 'Provider' };
const SESSION_ID = /^[A-Za-z0-9_-]{1,200}$/;

/** Stripe appends `?session_id=...` to successUrl itself, so it must not carry a query. */
export const SIGN_UP_RETURN_PATH = '/sign-up/complete';
export const SIGN_UP_CANCEL_PATH = '/sign-up?canceled=1';

const trim = value => String(value ?? '').trim();

/** Body of POST /authentication/create-registration-checkout. */
export function registrationCheckoutPayload({ planId, userType, origin }) {
  const base = trim(origin).replace(/\/+$/, '');
  return {
    planId: Number(planId),
    userType: USER_TYPES[trim(userType).toLowerCase()] || userType,
    successUrl: `${base}${SIGN_UP_RETURN_PATH}`,
    cancelUrl: `${base}${SIGN_UP_CANCEL_PATH}`
  };
}

/** Only an http(s) checkout URL is followed; anything else is an invalid answer. */
export function checkoutOutcome(data) {
  const url = data?.checkoutUrl;
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return { kind: 'invalid' };
  const outcome = { kind: 'checkout', url };
  if (typeof data.sessionId === 'string') outcome.sessionId = data.sessionId;
  if (typeof data.planName === 'string') outcome.planName = data.planName;
  if (typeof data.amount === 'number') outcome.amount = data.amount;
  return outcome;
}

/**
 * Body of POST /authentication/complete-registration. The e-mail is the username (one identity, one field).
 * `password` travels only when the user chose one after paying; a backend that generates it simply ignores it.
 */
export function completeRegistrationPayload({ sessionId, account, password }) {
  const email = trim(account.email).toLowerCase();
  const body = {
    sessionId: trim(sessionId), username: email,
    firstName: trim(account.firstName), lastName: trim(account.lastName), email,
    street: trim(account.street), number: trim(account.number), city: trim(account.city),
    postalCode: trim(account.postalCode), country: trim(account.country)
  };
  if (USER_TYPES[trim(account.accountType).toLowerCase()] === 'Provider') {
    body.companyName = trim(account.companyName);
    body.taxId = trim(account.taxId);
  }
  if (password) body.password = password;
  return body;
}

/** `session` when the backend signs the new user in, `created` when they must sign in themselves. */
export function completeRegistrationOutcome(data) {
  if (!data || typeof data !== 'object') return { kind: 'invalid' };
  if (data.token) return { kind: 'session', session: data };
  if (data.success === false || !data.username) return { kind: 'invalid' };
  return { kind: 'created', username: String(data.username), userType: String(data.userType ?? ''), temporaryPassword: String(data.generatedPassword ?? '') };
}

/** `?session_id=` from the router query: first string, shaped like a Stripe/demo id, else ''. */
export function readSessionId(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  const id = trim(typeof raw === 'string' ? raw : '');
  return SESSION_ID.test(id) ? id : '';
}
