import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, formatDateTime } from '../shared/format.js';

test('empty or invalid dates render as an empty string, never "Invalid Date"', () => {
  assert.equal(formatDate(null), '');
  assert.equal(formatDate('nope'), '');
  assert.equal(formatDateTime(undefined), '');
});

test('valid dates keep day/month/year and respect the locale choice', () => {
  assert.match(formatDate('2026-11-15T12:00:00Z', 'es'), /15\/11\/2026/);
  assert.match(formatDate('2026-11-15T12:00:00Z', 'en'), /11\/15\/2026/);
  assert.match(formatDateTime('2026-11-15T12:00:00Z', 'es'), /15\/11\/2026/);
});

import { formatWhen, dayBucket } from '../shared/format.js';

test('formatWhen: today/yesterday get a word + 24h time, older dates a short date, junk is empty', () => {
  const now = new Date('2026-11-26T15:00:00');
  assert.match(formatWhen('2026-11-26T00:31:00', 'es', now), /^Hoy.*00:31$/);
  assert.match(formatWhen('2026-11-25T18:05:00', 'en', now), /^Yesterday.*18:05$/);
  assert.doesNotMatch(formatWhen('2026-11-26T00:31:00', 'es', now), /a\. m\./);
  assert.match(formatWhen('2026-11-10T10:00:00', 'es', now), /10 nov/);
  assert.match(formatWhen('2025-03-10T10:00:00', 'es', now), /2025/);
  assert.equal(formatWhen('nope', 'es', now), '');
});

test('dayBucket groups into today / week / older', () => {
  const now = new Date('2026-11-26T15:00:00');
  assert.equal(dayBucket('2026-11-26T01:00:00', now), 'today');
  assert.equal(dayBucket('2026-11-22T12:00:00', now), 'week');
  assert.equal(dayBucket('2026-11-01T12:00:00', now), 'older');
  assert.equal(dayBucket(null, now), 'older');
});

test('formatWhen uses a 24h clock without the 24:xx midnight quirk', async () => {
  const { formatWhen } = await import('../shared/format.js');
  const now = new Date(2026, 10, 26, 12, 0);
  const out = formatWhen(new Date(2026, 10, 26, 0, 5), 'es', now);
  assert.match(out, /00:05/);
  assert.doesNotMatch(out, /24:05/);
});
