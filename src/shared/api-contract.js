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

/** Order-independent JSON so `{a,b}` and `{b,a}` hash alike. */
const stable = v => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x);

/**
 * One submission attempt = one key: key(payload) is stable across identical retries until done() is called
 * (after success), so a double click or a retry after a timeout never creates / charges twice. The key is bound
 * to the payload: edit the form between attempts and the next key(payload) rotates, so the server never replays
 * the old request for a different body.
 */
export function createSubmission() {
  let current = null;
  let bound;
  return {
    key(payload) {
      const hash = payload === undefined ? undefined : stable(payload);
      if (current && hash !== bound && hash !== undefined) current = null;
      current ??= newIdempotencyKey();
      if (hash !== undefined) bound = hash;
      return current;
    },
    done() { current = null; bound = undefined; }
  };
}

/** Last-request-wins guard: next() invalidates every earlier token, so a slow stale response can be ignored. */
export function createLatest() {
  let n = 0;
  return { next() { const id = ++n; return { isCurrent: () => id === n }; } };
}

/** Appends `incoming` rows whose id is not already present (offset paging can overlap when rows shift). */
export function mergeById(existing, incoming) {
  const seen = new Set(existing.map(r => String(r.id)));
  const out = [...existing];
  for (const row of incoming) {
    const id = String(row.id);
    if (seen.has(id)) continue;
    seen.add(id); out.push(row);
  }
  return out;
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
  if (p.status === 429) return p.retryAfter ? t('errors.http.429', { seconds: p.retryAfter }) : t('errors.http.429Generic');
  return t(`errors.http.${kind}`);
}

const WRITES = new Set(['put', 'patch', 'delete']);

/** Axios config for status-transition calls: a 409 means the screen is stale, so the shell refetches it. */
export const refetchOn409 = () => ({ meta: { refetchOn409: true } });

/**
 * What the shell should do about a failed request: 'sign-out' | 'refetch' | 'retry-after' | null.
 * A 409 only refetches for requests that opted in (refetchOn409); every other caller handles its own conflict
 * (e.g. a duplicate-email 409 keeps the form open with the user's input).
 */
export function sessionAction(error, config = {}) {
  const status = error?.response?.status;
  const method = String(config.method || 'get').toLowerCase();
  const url = String(config.url || '');
  // the code step shows its own inline errors (wrong code, expired challenge, lock-out countdown)
  // (sign-in / sign-up keep their inline 401 too, but a 429 there is not handled locally, so it still gets the Retry-After toast)
  if (/\/authentication\/(sign-(in|up)|verify-2fa)/.test(url) && status === 401) return null;
  if (/\/authentication\/verify-2fa/.test(url) && status === 429) return null;
  if (status === 401) return 'sign-out';
  if (status === 409) return WRITES.has(method) && config.meta?.refetchOn409 === true ? 'refetch' : null;
  if (status === 429) return 'retry-after';
  return null;
}

/** True when the shell already toasted this failure; callers then skip their own toast (one toast only). */
export const handledGlobally = error => ['refetch', 'retry-after'].includes(sessionAction(error, error?.config));
