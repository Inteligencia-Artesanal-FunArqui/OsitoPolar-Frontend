/** Signed-in user id, or null. Never falls back to another account. */
export function resolveUserId(user) {
  const id = user?.id;
  return id === undefined || id === null || id === '' ? null : id;
}

/**
 * Shared submit guard (equipment form, plans, rental checkout): never act as "another" account.
 * @returns {{ok: true, userId: *}|{ok: false, userId: null}}
 */
export function requireUserId(user) {
  const userId = resolveUserId(user);
  return userId === null ? { ok: false, userId: null } : { ok: true, userId };
}
