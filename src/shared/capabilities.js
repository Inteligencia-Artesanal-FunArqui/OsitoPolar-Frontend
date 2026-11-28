// What the connected backend can do. The demo adapter simulates everything; the real gateway has no endpoints
// for rental drafts / contracts / payments (CONTRACTS.md GAP rows) and no service-request "resolve".
export const isDemoMode = () => typeof import.meta !== 'undefined' && import.meta.env?.VITE_DEMO_MODE === 'true';

export function capabilitiesFor(demo) {
  return {
    rentalCheckout: true,            // POST /rental-equipment/request (pay first) in real mode, simulated in demo
    rentalDrafts: !!demo,            // PUT/PATCH /rentalRequests/{id}: GAP
    rentalContracts: !!demo,         // /rentalContracts (json-server style path, demo only): GAP
    rentalPayments: !!demo,          // /rentalPayments: GAP
    resolveServiceRequest: !!demo    // PUT /service-requests/{id}/status only accepts rejected|cancelled
  };
}

export const capabilities = () => capabilitiesFor(isDemoMode());

/** Real mode must never call endpoints the gateway does not have: throw locally instead of a doomed 404. */
export function assertCapability(name, caps = capabilities()) {
  if (caps[name]) return;
  const error = new Error('Not available yet');
  error.code = 'NOT_AVAILABLE';
  error.capability = name;
  throw error;
}
