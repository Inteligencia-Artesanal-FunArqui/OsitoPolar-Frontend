// /authentication, /users, /subscriptions, /contact
import { fail } from '../core.mjs';
import { accounts, subscriptionResources, contactInfo } from '../seed/catalog.mjs';
import { accountByLogin, accountById, allAccounts, passwordMatches } from '../accounts.mjs';
import registration from './registration.mjs';

const OPEN = ['pending', 'accepted', 'in_progress'];
const plan = id => subscriptionResources().find(p => p.id === id);

/** Real sign-in payload for an account that passed every step. The token carries the account id (not a real JWT). */
export const sessionPayload = acc => {
  const token = `demo-only-${acc.id}`;
  if (acc.userType === 'Technician') return { id: acc.id, username: acc.username, token, userType: acc.userType, profileId: acc.profileId, technicianId: acc.technicianId, companyName: acc.companyName };
  // real backend sign-in payloads: Owner {…maxUnits} / Provider {…maxClients, companyName}
  const common = { id: acc.id, username: acc.username, token, userType: acc.userType, profileId: acc.profileId, balance: acc.balance, planId: acc.planId };
  return acc.userType === 'Owner' ? { ...common, maxUnits: acc.maxUnits } : { ...common, maxClients: acc.maxClients, companyName: acc.companyName };
};

/** The challenge sign-in issues for an account with 2FA on; verify-2fa (routes/two-factor.mjs) only accepts that one. */
export const challengeFor = acc => `demo-challenge-${acc.id}`;

const signIn = ({ state, body }) => {
  const login = String(body.username ?? '').trim().toLowerCase();
  if (!login || !body.password) fail(400, 'Usuario y contraseña son obligatorios.');
  const acc = accountByLogin(state, login);
  if (!acc || !passwordMatches(acc, body.password)) fail(401, 'Usuario o contraseña incorrectos.');
  // a freshly registered account has no authenticator yet: like the real backend, the first sign-in is the 2FA setup
  if (acc.custom && !state.twoFactor?.[acc.id]?.configured) return { requiresTwoFactorSetup: true, username: acc.login, challengeToken: challengeFor(acc), qrCodeDataUrl: '', manualEntryKey: 'JBSW Y3DP EHPK 3PXP', message: 'Set up two-factor authentication to finish.' };
  // accounts that turned 2FA on (see routes/two-factor.mjs) get the code step, like the real backend
  if (state.twoFactor?.[acc.id]?.enabled) return { requires2FA: true, username: acc.login, challengeToken: challengeFor(acc), message: 'Please enter your 6-digit code.' };
  return sessionPayload(acc);
};

/** Real UserResource shape; counters come from live state. */
const technicianResource = (state, acc) => {
  const tech = state.technicians.find(t => t.id === acc.technicianId);
  const mine = state.workOrders.filter(w => w.assignedTechnicianId === acc.technicianId);
  return {
    id: acc.id, username: acc.username, userType: 'Technician', email: acc.email, memberSince: acc.memberSince, twoFactorEnabled: false, ownerProfile: null, providerProfile: null,
    technicianProfile: { technicianId: acc.technicianId, name: tech?.name ?? acc.username, specialization: tech?.specialization ?? '', phone: tech?.phone ?? '', averageRating: tech?.averageRating ?? 0, availability: tech?.availability ?? 'Available', companyName: acc.companyName,
      activeOrders: mine.filter(w => ['assigned', 'in_progress', 'on_hold'].includes(w.status)).length, completedOrders: mine.filter(w => ['completed', 'resolved'].includes(w.status)).length }
  };
};

const userResource = (state, acc) => {
  if (acc.userType === 'Technician') return technicianResource(state, acc);
  const open = state.serviceRequests.filter(r => OPEN.includes(r.status)).length;
  const p = plan(acc.planId);
  const owner = acc.userType === 'Owner';
  return {
    id: acc.id, username: acc.username, userType: acc.userType, email: acc.email, memberSince: acc.memberSince, twoFactorEnabled: !!state.twoFactor?.[acc.id]?.enabled,
    ownerProfile: owner ? { profileId: acc.profileId, balance: acc.balance, plan: { ...p, planType: 'Owner' }, maxEquipment: acc.maxUnits, currentEquipmentCount: state.equipment.length, activeServiceRequests: open } : null,
    providerProfile: owner ? null : { profileId: acc.profileId, companyName: acc.companyName, taxId: acc.taxId, balance: acc.balance, plan: { ...p, planType: 'Provider' }, maxClients: acc.maxClients, currentClientCount: 7, activeServiceRequests: open }
  };
};

const paymentNeeded = () => fail(403, 'Los cambios de plan requieren un pago, no están disponibles para su cuenta en este momento.');

export default [
  ['POST', '/authentication/sign-in', signIn],
  ['POST', '/authentication/sign-up', () => fail(403, 'El registro no está disponible en este momento.')],
  ...registration,
  ['GET', '/users', ({ state }) => [...allAccounts(state).map(a => ({ id: a.id, username: a.username, userType: null, ownerProfile: null, providerProfile: null })),
    ...state.users.map(u => ({ id: u.id, username: u.username, userType: null, ownerProfile: null, providerProfile: null }))]],
  ['GET', '/users/:id', ({ state, params }) => {
    const acc = accountById(state, params.id);
    if (acc) return userResource(state, acc);
    const legacy = state.users.find(u => String(u.id) === params.id);
    if (!legacy) fail(404, `User with id ${params.id} not found`);
    return { id: legacy.id, username: legacy.username, userType: null, memberSince: null, twoFactorEnabled: false, ownerProfile: null, providerProfile: null };
  }],
  ['GET', '/subscriptions', ({ query }) => subscriptionResources().filter(p => String(query('userType') || '').toLowerCase() === 'provider' ? p.id >= 4 : p.id <= 3)],
  ['POST', '/subscriptions/upgrade', paymentNeeded],
  ['GET', '/subscriptions/:id', ({ params }) => plan(Number(params.id)) || fail(404, 'Plan no encontrado.')],
  ['PATCH', '/subscriptions/:id', paymentNeeded],
  ['GET', '/contact', () => contactInfo]
];
