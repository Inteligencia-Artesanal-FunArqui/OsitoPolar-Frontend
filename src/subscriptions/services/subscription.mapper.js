/**
 * POST /subscriptions/upgrade: a free plan is applied (200 plan resource); a paid plan answers 402 with
 * `checkoutEndpoint`, which means "go through POST /payments/create-checkout-session".
 */
export function upgradeOutcome(error, data) {
  if (!error) return data ? { kind: 'applied' } : { kind: 'error' };
  return error.response?.status === 402 ? { kind: 'checkout' } : { kind: 'error' };
}

export const checkoutSessionPayload = (userId, planId, successUrl, cancelUrl) => ({ userId, planId, successUrl, cancelUrl });
