import test from 'node:test';
import assert from 'node:assert/strict';
import { workOrderSteps } from '../field-operations/work-order-steps.js';

const state = (r) => r.steps.map((s) => (s.done ? 'D' : s.current ? 'C' : '-')).join('');

test('happy path maps status to the right step', () => {
  assert.equal(state(workOrderSteps('created')), 'C---');
  assert.equal(state(workOrderSteps('assigned')), 'DC--');
  assert.equal(state(workOrderSteps('in_progress')), 'DDC-');
  assert.equal(state(workOrderSteps('InProgress')), 'DDC-');
  assert.equal(state(workOrderSteps('completed')), 'DDDD');
  assert.equal(state(workOrderSteps('resolved')), 'DDDD');
  assert.equal(workOrderSteps('assigned').flag, null);
});

test('cancelled is not step 0: no step is current or done, and it is flagged', () => {
  const r = workOrderSteps('cancelled');
  assert.equal(state(r), '----');
  assert.equal(r.flag, 'cancelled');
});

test('on_hold keeps the in-progress position but is flagged', () => {
  const r = workOrderSteps('on_hold');
  assert.equal(state(r), 'DDC-');
  assert.equal(r.flag, 'on_hold');
  assert.equal(workOrderSteps('OnHold').flag, 'on_hold');
});
