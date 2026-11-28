// Demo accounts: the seeded ones (catalog.mjs, shared demo password) plus the ones registered through the
// paid sign-up flow (state.registered, each with its own password kept only as a hash). Demo-only, not security.
import { accounts, DEMO_PASSWORD } from './seed/catalog.mjs';

export const allAccounts = state => [...accounts, ...(state.registered ?? [])];
const key = value => String(value ?? '').trim().toLowerCase();
export const accountByLogin = (state, login) => allAccounts(state).find(a => a.login === key(login));
export const accountById = (state, id) => allAccounts(state).find(a => String(a.id) === String(id));

/** FNV-1a: enough to avoid keeping the typed password in localStorage; not a real hash. */
export function hashPassword(password) {
  let h = 0x811c9dc5;
  for (const ch of `demo|${password}`) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16);
}
export const passwordMatches = (acc, password) => acc.passwordHash ? acc.passwordHash === hashPassword(password) : password === DEMO_PASSWORD;
