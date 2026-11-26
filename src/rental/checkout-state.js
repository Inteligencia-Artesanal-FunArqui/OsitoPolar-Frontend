/** Checkout state for a fresh equipment: used on first load and whenever the route param changes. */
export function freshCheckoutState() {
  return { equipmentData: null, configurationData: null, pricingData: null, error: null, submitted: null };
}
