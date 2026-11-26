/** Optimistic checklist toggle rollback: put the item back exactly as it was, no reload needed. */
export function rollbackChecklistItem(item, previousDone) {
  if (item) item.done = previousDone;
}
