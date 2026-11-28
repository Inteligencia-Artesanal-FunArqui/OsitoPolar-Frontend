import test from 'node:test';
import assert from 'node:assert/strict';
import { toOperationsPayload } from '../equipment/services/equipment-operations.mapper.js';

test('power toggle maps to the backend powerState enum', () => {
  assert.deepEqual(toOperationsPayload({ isPoweredOn: false }), { powerState: 'OFF' });
  assert.deepEqual(toOperationsPayload({ isPoweredOn: true }), { powerState: 'ON' });
});

test('set temperature maps to the backend temperature field', () => {
  assert.deepEqual(toOperationsPayload({ setTemperature: -18.5 }), { temperature: -18.5 });
});

test('backend-shaped fields pass through unchanged', () => {
  assert.deepEqual(toOperationsPayload({ powerState: 'STANDBY', temperature: 2, status: 'maintenance', notes: 'x' }),
    { powerState: 'STANDBY', temperature: 2, status: 'maintenance', notes: 'x' });
});
