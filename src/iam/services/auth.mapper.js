const USER_TYPES = { owner: 'Owner', provider: 'Provider' };

/** Registration is paid: the plan fields start the Stripe checkout. */
export function signUpPayload({ username, password, planId, userType, successUrl, cancelUrl }) {
  return {
    username: String(username ?? '').trim(),
    password,
    planId: Number(planId),
    userType: USER_TYPES[String(userType ?? '').toLowerCase()] || userType,
    successUrl,
    cancelUrl
  };
}

export function signUpOutcome(data = {}) {
  const url = data?.checkoutUrl;
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? { kind: 'checkout', url } : { kind: 'created' };
}
