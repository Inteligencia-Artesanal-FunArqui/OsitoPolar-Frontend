export const RENTAL_PATHS = {
  catalog: '/rental-equipment',
  pricing: '/rental-equipment/pricing',
  request: '/rental-equipment/request',
  mine: '/rental-equipment/requests/mine'
};

/** Catalog query: availability always, `type` as snake_case (cold_room|freezer|refrigerator), `q` searches name + model. */
export function rentalCatalogParams({ type, q } = {}) {
  return { ...(type ? { type } : {}), isAvailable: true, ...(q ? { q } : {}) };
}

/**
 * POST /rental-equipment/request is pay-first: only equipmentId + months + the Stripe return URLs are real fields,
 * totals are computed server-side. `demoExtras` (quantity, address...) are only passed when the demo adapter stores the request.
 */
export function rentalRequestToApi({ equipmentId, months, successUrl, cancelUrl }, { demoExtras } = {}) {
  const id = Number(equipmentId);
  return { equipmentId: Number.isNaN(id) ? equipmentId : id, months: Number(months), successUrl, cancelUrl, ...(demoExtras || {}) };
}

/** Where to go after the request call: a real Stripe URL, or the demo's simulated checkout. */
export function checkoutRedirectOf(data = {}) {
  const url = data?.checkoutUrl;
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) return { redirect: url, simulated: false };
  return { redirect: null, simulated: url === '#payment-simulation' };
}

/** GET /rental-equipment/requests/mine: equipment the owner already rents (status 'active'), not drafts. */
export function myRentalsFromApi(list = []) {
  return (Array.isArray(list) ? list : []).map(r => ({
    id: String(r.id), rentalEquipmentId: String(r.rentalEquipmentId ?? r.id), userId: r.userId, status: r.status || 'active',
    equipmentName: r.equipmentName || '', totalMonthlyPrice: Number(r.totalMonthlyPrice) || 0,
    startDate: r.startDate ?? null, endDate: r.endDate ?? null, providerId: r.providerId ?? null
  }));
}
