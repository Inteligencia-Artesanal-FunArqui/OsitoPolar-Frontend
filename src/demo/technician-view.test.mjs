// Pure view helpers of the technician portal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickNextOrder, checklistProgress, criticalEquipment, filterByQuery } from '../technician-portal/order-view.js';

test('pickNextOrder prefers in-progress work, then the first assigned, then next visit', () => {
  const a = { id: 1, status: 'assigned' }, b = { id: 2, status: 'in_progress' }, c = { id: 3, status: 'on_hold' };
  assert.deepEqual(pickNextOrder({ today: [a, b], nextVisit: c }), { order: b, action: 'continue' });
  assert.deepEqual(pickNextOrder({ today: [a], nextVisit: c }), { order: a, action: 'start' });
  assert.deepEqual(pickNextOrder({ today: [c], nextVisit: null }), { order: c, action: 'resume' });
  assert.deepEqual(pickNextOrder({ today: [], nextVisit: a }), { order: a, action: 'view' });
  assert.equal(pickNextOrder({ today: [], nextVisit: null }), null);
  assert.equal(pickNextOrder(null), null);
});

test('checklistProgress counts done items and tolerates missing lists', () => {
  assert.deepEqual(checklistProgress([{ done: true }, { done: false }, { done: true }]), { done: 2, total: 3, percent: 67 });
  assert.deepEqual(checklistProgress(undefined), { done: 0, total: 0, percent: 0 });
});

test('criticalEquipment finds the order unit only when its status is critical', () => {
  const list = [{ id: 1, temperatureStatus: 'critical', name: 'X' }, { id: 2, temperatureStatus: 'normal' }];
  assert.equal(criticalEquipment({ equipment: { id: 1 } }, list).name, 'X');
  assert.equal(criticalEquipment({ equipment: { id: 2 } }, list), null);
  assert.equal(criticalEquipment({ equipment: null }, list), null);
  assert.equal(criticalEquipment({ equipment: { id: 1 } }, null), null);
});

test('filterByQuery matches case/accent-insensitively on chosen fields', () => {
  const rows = [{ name: 'Cámara Fría', sku: 'A1' }, { name: 'Bomba', sku: 'Z9' }];
  assert.equal(filterByQuery(rows, 'camara', ['name', 'sku']).length, 1);
  assert.equal(filterByQuery(rows, 'z9', ['name', 'sku']).length, 1);
  assert.equal(filterByQuery(rows, '  ', ['name']).length, 2);
  assert.equal(filterByQuery(rows, 'nada', ['name']).length, 0);
});

import { firstName } from '../technician-portal/order-view.js';

test('firstName turns a login into a friendly name', () => {
  assert.equal(firstName('ana.tecnica@demo.local'), 'Ana');
  assert.equal(firstName('rosa_perez'), 'Rosa');
  assert.equal(firstName('Pedro'), 'Pedro');
  assert.equal(firstName(''), '');
  assert.equal(firstName(undefined), '');
});
