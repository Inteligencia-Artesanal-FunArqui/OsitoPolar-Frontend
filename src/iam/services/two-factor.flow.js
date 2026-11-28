// Pure two-factor logic (no Vue, no axios): sign-in outcome classifier, code normaliser, payload/response mappers,
// failure classifier, countdown helpers and the step reducer the sign-in page drives. Node-testable.

import { parseProblem } from '../../shared/api-contract.js';

const PNG_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

/** Digits only, at most 6: typed, pasted ("123 456") or autofilled by the OS. */
export const normalizeCode = raw => String(raw ?? '').replace(/\D/g, '').slice(0, 6);
export const isCompleteCode = code => /^\d{6}$/.test(String(code ?? ''));

/** Raw base32 key -> uppercase groups of four ("JBSW Y3DP"), the way authenticator apps show it. */
export const groupSecret = key => String(key ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().replace(/(.{4})(?=.)/g, '$1 ');

/** Only an inline PNG is rendered as an image; anything else (remote URL, other MIME) is dropped. */
export function setupInfo(data) {
  const qr = typeof data?.qrCodeDataUrl === 'string' && PNG_DATA_URL.test(data.qrCodeDataUrl) ? data.qrCodeDataUrl : '';
  const manualKey = groupSecret(data?.manualEntryKey);
  return { qrCodeDataUrl: qr, manualKey, rawKey: manualKey.replace(/ /g, '') };
}

/** POST /authentication/sign-in -> session | verify (requires2FA) | setup (requiresTwoFactorSetup) | unknown. */
export function classifySignIn(data) {
  if (!data || typeof data !== 'object') return { kind: 'unknown' };
  if (data.token) return { kind: 'session' };
  const challengeToken = typeof data.challengeToken === 'string' ? data.challengeToken : '';
  const username = String(data.username ?? '');
  if (data.requiresTwoFactorSetup) return { kind: 'setup', username, challengeToken, ...setupInfo(data) };
  if (data.requires2FA) return { kind: 'verify', username, challengeToken };
  return { kind: 'unknown' };
}

/** Body of POST /authentication/verify-2fa; the challenge travels only when the backend issued one. */
export function verifyPayload({ username, code, challengeToken }) {
  const body = { username: String(username ?? '').trim(), code: normalizeCode(code) };
  if (challengeToken) body.challengeToken = challengeToken;
  return body;
}

/** Same provisioning URI the backend encodes in the QR: lets a phone user open the authenticator app with one tap. */
export function otpauthUri(username, rawKey) {
  if (!/^[A-Z2-7]+$/i.test(String(rawKey ?? ''))) return '';
  return `otpauth://totp/OsitoPolar:${encodeURIComponent(String(username ?? ''))}?secret=${rawKey.toUpperCase()}&issuer=OsitoPolar`;
}

/** GET /authentication/2fa-status */
export const statusInfo = data => ({ enabled: data?.twoFactorEnabled === true, configured: data?.twoFactorConfigured === true });

/** HTTP failure of a code step -> what the UI should do about it. */
export function failureKind({ status = 0, retryAfter = null } = {}) {
  if (status === 429) return { kind: 'locked', retryAfter: retryAfter > 0 ? retryAfter : 60 };
  if (status === 401) return { kind: 'expired' };
  if (status === 400) return { kind: 'invalid' };
  if (!status) return { kind: 'network' };
  return { kind: status >= 500 ? 'server' : 'other' };
}

/** failureKind for an axios error: the lock-out length comes straight from the Retry-After response header. */
export const failureFromError = error => failureKind({ status: error?.response?.status ?? 0, retryAfter: parseProblem(error).retryAfter });

export const remainingSeconds = (until, now) => (until > now ? Math.ceil((until - now) / 1000) : 0);
export function formatWait(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const initialFlow = () => ({ step: 'credentials', username: '', challengeToken: '', setup: null, error: null, lockedUntil: 0 });

/** steps: credentials | verify | setup | done. events: signin | back | attempt | ok | fail. error: null | invalid | locked | expired | network | server | other. */
export function reduceFlow(state, event) {
  switch (event.type) {
    case 'signin': {
      const o = event.outcome;
      if (o.kind === 'verify') return { ...initialFlow(), step: 'verify', username: o.username, challengeToken: o.challengeToken };
      if (o.kind === 'setup') return { ...initialFlow(), step: 'setup', username: o.username, challengeToken: o.challengeToken, setup: { qrCodeDataUrl: o.qrCodeDataUrl, manualKey: o.manualKey, rawKey: o.rawKey } };
      if (o.kind === 'session') return { ...initialFlow(), step: 'done' };
      return initialFlow();
    }
    case 'back': return initialFlow();
    // a new code attempt starts: drop the previous error so the same failure twice still changes state (field reset + refocus)
    case 'attempt': return { ...state, error: null };
    case 'ok': return { ...state, step: 'done', error: null, lockedUntil: 0 };
    case 'fail': {
      const f = event.failure;
      if (f.kind === 'expired') return { ...initialFlow(), error: 'expired' };
      if (f.kind === 'locked') return { ...state, error: 'locked', lockedUntil: event.now + f.retryAfter * 1000 };
      return { ...state, error: f.kind, lockedUntil: 0 };
    }
    default: return state;
  }
}

export const canSubmit = (state, code, now, busy) => !busy && isCompleteCode(code) && remainingSeconds(state.lockedUntil, now) === 0;
