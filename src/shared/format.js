/**
 * Locale-aware date helpers so pages stop hard-coding 'es-PE' / 'en-US'.
 * `locale` is the vue-i18n code ('es' | 'en'); falls back to the browser when the date is invalid.
 */
const INTL = { es: 'es-PE', en: 'en-US' };

function toDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value, locale = 'es') {
  const date = toDate(value);
  return date ? date.toLocaleDateString(INTL[locale] || locale, { year: 'numeric', month: '2-digit', day: '2-digit' }) : '';
}

export function formatDateTime(value, locale = 'es') {
  const date = toDate(value);
  return date
    ? date.toLocaleString(INTL[locale] || locale, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    : '';
}

/** 1-decimal temperature, locale-aware (es uses es-PE, which writes a dot: "-12.4" in both). No unit; callers add "°C". */
export function formatTemp(value, locale = 'es', digits = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '-';
  return n.toLocaleString(INTL[locale] || locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** "-22,0 a -18,0 °C" style range label. */
export function formatTempRange(min, max, locale = 'es', joiner = 'a') {
  return `${formatTemp(min, locale)} ${joiner} ${formatTemp(max, locale)} °C`;
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const DAY = 86400000;

/**
 * Short, scannable date: "Hoy, 00:31" / "Ayer, 18:05" / "Mañana, 08:00" / "24 nov" (+ year when it is not this year).
 * 24h clock on purpose: no "a. m." noise. Full datetime belongs in a title/tooltip (formatDateTime).
 */
export function formatWhen(value, locale = 'es', now = new Date()) {
  const date = toDate(value);
  if (!date) return '';
  const loc = INTL[locale] || locale;
  const diff = Math.round((dayStart(date) - dayStart(now)) / DAY);
  const time = date.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (Math.abs(diff) <= 1) {
    const word = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' }).format(diff, 'day');
    return `${cap(word)}, ${time}`;
  }
  const opts = { day: 'numeric', month: 'short' };
  if (date.getFullYear() !== now.getFullYear()) opts.year = 'numeric';
  return date.toLocaleDateString(loc, opts).replace(/\.$/, '');
}

/** 'today' | 'week' (last 7 days) | 'older' - grouping for the notification centre. */
export function dayBucket(value, now = new Date()) {
  const date = toDate(value);
  if (!date) return 'older';
  const diff = Math.round((dayStart(now) - dayStart(date)) / DAY);
  if (diff <= 0) return 'today';
  return diff < 7 ? 'week' : 'older';
}

/** "hace 5 min" / "3 hours ago": compact relative time for lists; empty string for an invalid date. */
export function formatRelative(value, locale = 'es', now = new Date()) {
  const date = toDate(typeof value === 'number' ? new Date(value) : value);
  if (!date) return '';
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  const rtf = new Intl.RelativeTimeFormat(INTL[locale] || locale, { numeric: 'auto', style: 'short' });
  if (abs < 45) return locale === 'en' ? 'just now' : 'ahora';
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), 'hour');
  return rtf.format(Math.round(seconds / 86400), 'day');
}

/** Subscription catalog currency; must match the backend CatalogPrice.Currency (soles). */
export const CATALOG_CURRENCY = 'PEN';

/** Plan price as money in the catalog currency, e.g. "S/ 176.00". Empty when the price is missing. */
export function formatPlanPrice(value, locale = 'es') {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return '';
  return new Intl.NumberFormat(INTL[locale] || INTL.es, { style: 'currency', currency: CATALOG_CURRENCY }).format(Number(value));
}
