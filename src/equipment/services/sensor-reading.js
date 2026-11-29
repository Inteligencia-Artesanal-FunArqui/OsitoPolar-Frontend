// Pure sensor-dialog maths. A missing reading must never be shown as 0 °C.
const toFinite = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export function reading(equipment) {
  const value = toFinite(equipment?.currentTemperature);
  if (value === null) return { hasReading: false, value: null, range: null, fillPct: 0 };

  const optMin = toFinite(equipment?.optimalTemperatureMin) ?? value;
  const optMax = toFinite(equipment?.optimalTemperatureMax) ?? value;
  const min = Math.floor(Math.min(optMin, value) - 5);
  const max = Math.ceil(Math.max(optMax, value) + 5);
  const range = { min, max: max > min ? max : min + 1 };
  const pct = ((value - range.min) / (range.max - range.min)) * 100;
  return { hasReading: true, value, range, fillPct: Math.min(100, Math.max(0, pct)) };
}
