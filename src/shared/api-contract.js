// Shared wire-contract helpers (pure, node-testable): idempotency keys, paging headers, problem+json errors.

/** crypto.randomUUID with a v4 fallback for insecure contexts (plain http dev hosts). */
export function newIdempotencyKey() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes); else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = [...bytes].map(b => b.toString(16).padStart(2, '0'));
  return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h.slice(8, 10).join('')}-${h.slice(10).join('')}`;
}

/** axios request config carrying the Idempotency-Key header. */
export const idempotencyConfig = key => ({ headers: { 'Idempotency-Key': key } });

/**
 * One submission attempt = one key: key() is stable across retries until done() is called (after success),
 * so a double click or a retry after a timeout never creates / charges twice.
 */
export function createSubmission() {
  let current = null;
  return {
    key() { current ??= newIdempotencyKey(); return current; },
    done() { current = null; }
  };
}

export const PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

const headerOf = (headers, name) => {
  if (!headers) return undefined;
  if (typeof headers.get === 'function') return headers.get(name) ?? undefined;
  const key = Object.keys(headers).find(k => k.toLowerCase() === name);
  return key ? headers[key] : undefined;
};

/** X-Total-Count, or the loaded length when the server sent none. */
export function totalCount(headers, fallback = 0) {
  const n = Number(headerOf(headers, 'x-total-count'));
  return Number.isFinite(n) && headerOf(headers, 'x-total-count') !== undefined ? n : fallback;
}

export function pageParams(page = 1, pageSize = PAGE_SIZE) {
  const p = Math.floor(Number(page));
  const s = Math.floor(Number(pageSize));
  return { page: p >= 1 ? p : 1, pageSize: s >= 1 ? Math.min(s, MAX_PAGE_SIZE) : PAGE_SIZE };
}

export const hasMore = (loaded, total) => Number(loaded) < Number(total);

/** problem+json (title/detail/status) with the legacy `{message}` body as detail fallback. */
export function parseProblem(error) {
  const res = error?.response;
  const data = res?.data && typeof res.data === 'object' ? res.data : {};
  const retry = Number(headerOf(res?.headers, 'retry-after'));
  return {
    status: res?.status ?? 0,
    title: data.title || '',
    detail: data.detail || data.message || '',
    retryAfter: Number.isFinite(retry) && retry > 0 ? retry : null,
    extensions: data
  };
}

const KNOWN = new Set([400, 401, 402, 403, 404, 409, 422, 429]);
export function problemKind(status) {
  if (!status) return 'network';
  return KNOWN.has(status) ? String(status) : (status >= 500 ? 'server' : 'other');
}

/** Detail from the backend is already user-grade for validation/conflict errors; everything else gets an i18n sentence. */
const DETAIL_WINS = new Set([400, 409, 422]);
export function problemMessage(error, t) {
  const p = parseProblem(error);
  if (DETAIL_WINS.has(p.status) && (p.detail || p.title)) return p.detail || p.title;
  const kind = problemKind(p.status);
  return p.status === 429 && p.retryAfter ? t('errors.http.429', { seconds: p.retryAfter }) : t(`errors.http.${kind}`);
}

const WRITES = new Set(['put', 'patch', 'delete']);
/** What the shell should do about a failed request: 'sign-out' | 'refetch' | 'retry-after' | 'checkout' | null. */
export function sessionAction(error, config = {}) {
  const status = error?.response?.status;
  const method = String(config.method || 'get').toLowerCase();
  const url = String(config.url || '');
  // the code step shows its own inline errors (wrong code, expired challenge, lock-out countdown)
  if (/\/authentication\/(sign-(in|up)|verify-2fa)/.test(url) && (status === 401 || status === 429)) return null;
  if (status === 401) return 'sign-out';
  if (status === 409) return WRITES.has(method) ? 'refetch' : null;
  if (status === 429) return 'retry-after';
  if (status === 402) return 'checkout';
  return null;
}
