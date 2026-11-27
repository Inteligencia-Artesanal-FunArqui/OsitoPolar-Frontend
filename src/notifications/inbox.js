/** PATCH every id; one failure never hides the rest. Returns how many failed. */
export async function settleMarkAll(ids, markOne) {
  const results = await Promise.allSettled(ids.map((id) => markOne(id)));
  return { failed: results.filter((r) => r.status === 'rejected').length };
}

/** What the page tells the user after "mark all read". */
export function markAllFeedback(failed) {
  return failed
    ? { severity: 'warn', key: 'notifications.markPartial', partial: true, count: failed }
    : { severity: 'success', key: 'notifications.allMarked', partial: false };
}

/** How many notifications are still unread after a one-shot "mark all": none on success, else the real count (min 1). */
export function unreadStillPending(ok, unreadLeft) {
  return ok ? 0 : Math.max(1, unreadLeft);
}
