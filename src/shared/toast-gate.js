/** Toast pile-up guard: dedupe identical toasts and cap sticky (warn/error) ones. Pure, so node can test it. */
export const MAX_STICKY = 3;
export const DEDUPE_MS = 10000;

const keyOf = (m) => `${m.severity || ''}|${m.summary || ''}|${m.detail || ''}`;
let seq = 0;

/**
 * @param {Array} history previous entries {id, key, at, sticky, dismissed}
 * @returns {{show: boolean, history: Array, id?: number}}
 */
export function shouldShowToast(history, msg, now = Date.now()) {
  const key = keyOf(msg);
  const live = history.filter((h) => now - h.at < DEDUPE_MS || (h.sticky && !h.dismissed));
  if (live.some((h) => h.key === key && now - h.at < DEDUPE_MS)) return { show: false, history: live };
  const sticky = !!msg.sticky || msg.severity === 'error' || msg.severity === 'warn';
  if (sticky && live.filter((h) => h.sticky && !h.dismissed).length >= MAX_STICKY) return { show: false, history: live };
  const id = ++seq;
  return { show: true, id, history: [...live, { id, key, at: now, sticky, dismissed: false }] };
}

/** Frees the sticky slot when the user closes a toast. */
export function dismissToast(history, id) {
  return history.map((h) => (h.id === id ? { ...h, dismissed: true } : h));
}

/** Mutable holder used by the $toast wrapper and the toast close handler in App.vue. */
export const toastHistory = { list: [] };
