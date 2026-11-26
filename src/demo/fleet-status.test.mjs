import test from 'node:test';
import assert from 'node:assert/strict';
import { Equipment } from '../equipment/models/equipment.entity.js';
import { attentionList, fleetCounts, unitIssue, unitState } from '../equipment/fleet-status.js';
import { formatTemp } from '../shared/format.js';

const unit = (over) => new Equipment({ id: 1, status: 'Active', isPoweredOn: true, currentTemperature: -20, optimalTemperatureMin: -22, optimalTemperatureMax: -18, ...over });

test('in-range active unit has no issue', () => {
  assert.equal(unitIssue(unit({})), null);
  assert.equal(unitState(unit({})), 'normal');
});

test('far from range is danger, close is warning, with direction', () => {
  assert.deepEqual(unitIssue(unit({ currentTemperature: -12 })), { severity: 'danger', reason: 'high' });
  assert.deepEqual(unitIssue(unit({ currentTemperature: -17.9 })), { severity: 'warning', reason: 'high' });
  assert.equal(unitIssue(unit({ currentTemperature: -30 })).reason, 'low');
});

test('out of service alerts; maintenance and powered-off units do not', () => {
  assert.equal(unitIssue(unit({ status: 'OutOfService', currentTemperature: 14 })).reason, 'offline');
  assert.equal(unitIssue(unit({ status: 'Maintenance', currentTemperature: 14 })), null);
  assert.equal(unitIssue(unit({ isPoweredOn: false, currentTemperature: 14 })), null);
});

test('attention list is worst first and counts add up', () => {
  const fleet = [unit({ id: 1 }), unit({ id: 2, currentTemperature: -17.9 }), unit({ id: 3, currentTemperature: -10 }), unit({ id: 4, status: 'Maintenance' })];
  assert.deepEqual(attentionList(fleet).map((x) => x.eq.id), [3, 2]);
  const c = fleetCounts(fleet);
  assert.equal(c.inRange + c.critical + c.warning + c.maintenance + c.offline, c.total);
});

test('formatTemp is locale aware and safe on junk', () => {
  assert.equal(formatTemp(-12, 'es'), '-12.0');
  assert.equal(formatTemp(-12.4, 'en'), '-12.4');
  assert.equal(formatTemp(undefined), '-');
});
