const ORDER = ['created', 'assigned', 'in_progress', 'completed'];

/** Normalise 'InProgress' / 'on-hold' / 'Resolved' style statuses to snake_case keys. */
function normalise(status) {
  const raw = String(status ?? '').replace(/([a-z])([A-Z])/g, '$1_$2').replace(/-/g, '_').toLowerCase();
  return raw === 'resolved' ? 'completed' : raw;
}

/**
 * Status -> timeline steps + optional flag.
 * cancelled: nothing done/current (never faked as step 0); on_hold: stays at in_progress, flagged.
 */
export function workOrderSteps(status) {
  const cur = normalise(status);
  if (cur === 'cancelled') {
    return { flag: 'cancelled', steps: ORDER.map((key) => ({ key, done: false, current: false })) };
  }
  const idx = cur === 'on_hold' ? 2 : Math.max(ORDER.indexOf(cur), 0);
  return {
    flag: cur === 'on_hold' ? 'on_hold' : null,
    steps: ORDER.map((key, i) => ({ key, done: i < idx || (cur === 'completed' && i === idx), current: i === idx && cur !== 'completed' }))
  };
}
