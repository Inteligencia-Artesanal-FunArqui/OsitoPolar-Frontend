/** Signed-in user id, or null. Never falls back to another account. */
export function resolveUserId(user) {
  const id = user?.id;
  return id === undefined || id === null || id === '' ? null : id;
}
