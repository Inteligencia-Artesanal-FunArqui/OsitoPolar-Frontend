// Backend transition tables (snake_case). The UI offers only what the backend accepts.
export const WORK_ORDER_TRANSITIONS = {
  created: ['assigned', 'cancelled'],
  assigned: ['in_progress', 'on_hold', 'resolved', 'cancelled'],
  in_progress: ['on_hold', 'resolved', 'completed', 'cancelled'],
  on_hold: ['in_progress', 'cancelled'],
  resolved: ['completed'],
  completed: [],
  cancelled: []
};

export const SERVICE_REQUEST_TRANSITIONS = {
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['in_progress', 'resolved', 'cancelled'],
  in_progress: ['resolved', 'cancelled'],
  resolved: [],
  completed: [],
  cancelled: [],
  rejected: []
};

const TABLES = { workOrder: WORK_ORDER_TRANSITIONS, serviceRequest: SERVICE_REQUEST_TRANSITIONS };

/** 'InProgress' | 'in-progress' | 'On Hold' -> 'in_progress' | 'on_hold' */
export const normalizeStatus = value => String(value ?? '').trim()
  .replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[\s-]+/g, '_').toLowerCase();

export const nextStatuses = (kind, from) => [...(TABLES[kind]?.[normalizeStatus(from)] ?? [])];
export const canTransition = (kind, from, to) => nextStatuses(kind, from).includes(normalizeStatus(to));
