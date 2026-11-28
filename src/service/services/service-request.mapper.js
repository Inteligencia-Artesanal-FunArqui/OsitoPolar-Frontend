import { pageParams } from '../../shared/api-contract.js';
import { normalizeStatus } from '../../shared/status-transitions.js';

/**
 * GET /service-requests query. The backend scopes the list from the token and ignores userId / companyId / clientId,
 * so only status, equipmentId and paging are sent.
 */
export function serviceRequestListParams({ status, equipmentId, page, pageSize } = {}) {
  const params = { ...(status ? { status: normalizeStatus(status) } : {}), ...(equipmentId !== undefined && equipmentId !== null && equipmentId !== '' ? { equipmentId } : {}) };
  return { ...params, ...pageParams(page, pageSize) };
}

/** Backend resource -> entity input (snake_case status, assignedTechnicianId, legacy technicianId / rating still read). */
export function serviceRequestFromApi(item = {}) {
  return {
    ...item,
    status: normalizeStatus(item.status),
    assignedTechnicianId: item.assignedTechnicianId ?? item.technicianId ?? null,
    customerFeedbackRating: item.customerFeedbackRating ?? item.rating ?? null
  };
}
