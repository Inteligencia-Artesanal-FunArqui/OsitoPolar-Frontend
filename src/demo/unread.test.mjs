import test from 'node:test';
import assert from 'node:assert/strict';
import { unread, setUnread, refreshUnread } from '../notifications/unread.js';

const item = (isUnread) => ({ isUnread: () => isUnread });

test('setUnread clamps negatives and junk to 0', () => {
  setUnread(5);
  assert.equal(unread.count, 5);
  setUnread(-3);
  assert.equal(unread.count, 0);
  setUnread('abc');
  assert.equal(unread.count, 0);
  setUnread(undefined);
  assert.equal(unread.count, 0);
  setUnread('7');
  assert.equal(unread.count, 7);
});

test('refreshUnread publishes the unread count', async () => {
  const svc = { getAllForUser: async () => [item(true), item(false), item(true)] };
  await refreshUnread(svc, 1);
  assert.equal(unread.count, 2);
});

test('refreshUnread keeps the last count when the service fails', async () => {
  setUnread(4);
  const svc = { getAllForUser: async () => { throw new Error('down'); } };
  await refreshUnread(svc, 1);
  assert.equal(unread.count, 4);
});

test('refreshUnread without a user id never queries and resets to 0', async () => {
  setUnread(4);
  let called = false;
  const svc = { getAllForUser: async () => { called = true; return [item(true)]; } };
  await refreshUnread(svc, undefined);
  assert.equal(called, false);
  assert.equal(unread.count, 0);
});
