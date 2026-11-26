/** Toast pile-up guard: dedupe identical toasts and cap sticky (warn/error) ones. Pure, so node can test it. */
export const MAX_STICKY = 3;
export const DEDUPE_MS = 10000;
/** A sticky toast removed without a close event (removeGroup, programmatic remove) frees its slot after this. */
export const STICKY_TTL_MS = 60000;

const keyOf = (m) => `${m.severity || ''}|${m.summary || ''}|${m.detail || ''}`;
let seq = 0;
const isLiveSticky = (h, now) => h.sticky && !h.dismissed && now - h.at < STICKY_TTL_MS;

/**
 * @param {Array} history previous entries {id, key, at, sticky, dismissed}
 * @returns {{show: boolean, history: Array, id?: number}}
 */
export function shouldShowToast(history, msg, now = Date.now()) {
  const key = keyOf(msg);
  if (history.some((h) => h.key === key && now - h.at < DEDUPE_MS)) {
    return { show: false, history: history.filter((h) => now - h.at < DEDUPE_MS || isLiveSticky(h, now)) };
  }
  // a stale sticky with the same key is superseded by the fresh one
  const live = history.filter((h) => h.key !== key && (now - h.at < DEDUPE_MS || isLiveSticky(h, now)));
  const sticky = !!msg.sticky || msg.severity === 'error' || msg.severity === 'warn';
  if (sticky && live.filter((h) => isLiveSticky(h, now)).length >= MAX_STICKY) return { show: false, history: live };
  const id = ++seq;
  return { show: true, id, history: [...live, { id, key, at: now, sticky, dismissed: false }] };
}

/** Frees the sticky slot when the user closes a toast. */
export function dismissToast(history, id) {
  return history.map((h) => (h.id === id ? { ...h, dismissed: true } : h));
}

/** Reads our id back from PrimeVue's close event ({ message }); null when the toast was not stamped. */
export function toastIdFromClose(event) {
  const tid = event?.message?.data?.tid;
  return tid === undefined || tid === null ? null : tid;
}

/** removeGroup / removeAllGroups wipe the visible toasts without close events: forget every slot. */
export function clearToastHistory() {
  return [];
}

/** Mutable holder used by the $toast wrapper and the toast close handler in App.vue. */
export const toastHistory = { list: [] };
