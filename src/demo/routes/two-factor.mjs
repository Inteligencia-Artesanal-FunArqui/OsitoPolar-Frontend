// /authentication 2FA endpoints, mirroring the real IAM contract (AuthenticationController + TwoFactorGuard).
// Demo rules: the "authenticator" code is always 123456; 5 wrong codes in 10 minutes lock verify-2fa (429 + Retry-After: 600).
// Per-account state lives in state.twoFactor[accountId] = { enabled, configured, fails: [epochMs] } (created lazily, persisted with the rest).
import { fail } from '../core.mjs';
import { accountByLogin, accountById } from '../accounts.mjs';
import { sessionPayload, challengeFor } from './iam.mjs';

export { DEMO_CODE } from '../demo-code.js';
import { DEMO_CODE } from '../demo-code.js';
const MAX_FAILS = 5;
const WINDOW_MS = 10 * 60 * 1000;
const DEMO_KEY = 'JBSWY3DPEHPK3PXP';

const entry = (state, acc) => { state.twoFactor ??= {}; return (state.twoFactor[acc.id] ??= { enabled: false, configured: false, fails: [] }); };
const header = (config, name) => { const h = config?.headers; return String((typeof h?.get === 'function' ? h.get(name) : h?.[name] ?? h?.[name.toLowerCase()]) ?? ''); };

/** Caller from the demo token; a body/query username for somebody else is refused like EnsureCallerIs. */
function caller({ config, state }, username) {
  const m = /^Bearer demo-only-(\d+)$/.exec(header(config, 'Authorization').trim());
  const acc = m && accountById(state, m[1]);
  if (!acc) fail(401, 'Inicia sesión para continuar.');
  if (username && ![acc.login, acc.username.toLowerCase()].includes(String(username).trim().toLowerCase())) fail(403, 'Two-factor settings can only be changed for the authenticated user.');
  return acc;
}

const verify = ({ state, body, now }) => {
  const acc = accountByLogin(state, body.username);
  const e = acc && entry(state, acc);
  // a registered account without an authenticator verifies its first code as the setup step (that code turns 2FA on)
  const settingUp = !!acc?.custom && !e.configured;
  // like the real backend: no valid challenge, or an account that never turned 2FA on, is an invalid challenge (never a silent enable)
  if (!acc || (!e.enabled && !settingUp) || body.challengeToken !== challengeFor(acc)) fail(401, 'Invalid or expired challenge.');
  e.fails = e.fails.filter(t => now.getTime() - t < WINDOW_MS);
  if (e.fails.length >= MAX_FAILS) fail(429, 'Too many failed verification attempts. Try again later.', { 'retry-after': String(WINDOW_MS / 1000) });
  if (String(body.code ?? '') !== DEMO_CODE) {
    e.fails.push(now.getTime());
    fail(400, 'Failed to verify 2FA code');
  }
  e.fails = [];
  if (settingUp) Object.assign(e, { enabled: true, configured: true });
  return sessionPayload(acc);
};

export default [
  ['POST', '/authentication/verify-2fa', verify],
  ['POST', '/authentication/initiate-2fa', ctx => {
    caller(ctx, ctx.body.username);
    // no PNG in the demo: the UI falls back to the grouped key (the real backend sends qrCodeDataUrl)
    return { qrCodeDataUrl: '', manualEntryKey: DEMO_KEY.replace(/(.{4})(?=.)/g, '$1 '), message: `Demo: any authenticator works, the code is ${DEMO_CODE}.` };
  }],
  ['POST', '/authentication/enable-2fa', ctx => {
    const acc = caller(ctx, ctx.body.username);
    if (String(ctx.body.code ?? '') !== DEMO_CODE) fail(400, 'Failed to enable 2FA');
    Object.assign(entry(ctx.state, acc), { enabled: true, configured: true });
    return { message: 'Two-factor authentication enabled successfully' };
  }],
  ['POST', '/authentication/disable-2fa', ctx => {
    const acc = caller(ctx, ctx.body.username);
    // the backend validates the current code before turning 2FA off
    if (String(ctx.body.code ?? '') !== DEMO_CODE) fail(400, 'Failed to disable 2FA');
    entry(ctx.state, acc).enabled = false;
    return { message: 'Two-factor authentication disabled successfully' };
  }],
  ['GET', '/authentication/2fa-status', ctx => {
    const acc = caller(ctx, ctx.query('username'));
    const e = entry(ctx.state, acc);
    return { username: acc.login, twoFactorEnabled: e.enabled, twoFactorConfigured: e.configured };
  }]
];
