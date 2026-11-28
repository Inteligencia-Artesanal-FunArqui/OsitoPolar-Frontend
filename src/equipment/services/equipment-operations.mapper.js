/**
 * UI → backend payload for PATCH /equipments/{id}/operations.
 * The backend reads {temperature, powerState: ON|OFF|STANDBY, status, notes, location}
 * and silently ignores UI-style keys, so a toggle looked applied but never persisted.
 */
export function toOperationsPayload(ui = {}) {
  const out = {};
  for (const [key, value] of Object.entries(ui)) {
    if (key === 'isPoweredOn') out.powerState = value ? 'ON' : 'OFF';
    else if (key === 'setTemperature') out.temperature = value;
    else out[key] = value;
  }
  return out;
}
