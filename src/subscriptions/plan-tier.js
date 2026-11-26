/** "Standard (Snow Bear)" -> { tier: 'Standard', subtitle: 'Snow Bear' }; plain names keep an empty subtitle. */
export function parsePlanName(name) {
  const m = /^\s*(.*?)\s*\(([^)]+)\)\s*$/.exec(String(name ?? ''));
  return m ? { tier: m[1], subtitle: m[2] } : { tier: String(name ?? '').trim(), subtitle: '' };
}

/** 'current' | 'up' | 'down' relative to the account's plan; null when there is no comparable current plan. */
export function planDirection(plan, current) {
  if (!current) return null;
  if (String(plan.id) === String(current.id)) return 'current';
  return plan.price > current.price ? 'up' : 'down';
}
