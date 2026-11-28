import { pageParams } from '../../shared/api-contract.js';
import { normalizeStatus } from '../../shared/status-transitions.js';

/** Canonical backend route (the camelCase /workOrders alias exists only at the gateway). */
export const WORK_ORDERS_PATH = '/work-orders';

export function workOrderListParams({ status, assignedTechnicianId, equipmentId, serviceRequestId, page, pageSize } = {}) {
  const filters = { status: status ? normalizeStatus(status) : undefined, assignedTechnicianId, equipmentId, serviceRequestId };
  const clean = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  return { ...clean, ...pageParams(page, pageSize) };
}

export const workOrderFromApi = (item = {}) => ({ ...item, status: normalizeStatus(item.status) });
