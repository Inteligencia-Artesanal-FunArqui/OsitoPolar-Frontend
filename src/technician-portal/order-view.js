/** Pure helpers for the technician screens (kept out of the components so they are testable). */

/** The one order "Mi jornada" pushes: in-progress first, then the first assigned, then held, then the next visit. */
export function pickNextOrder(data) {
  const today = data?.today || [];
  const running = today.find((o) => o.status === 'in_progress');
  if (running) return { order: running, action: 'continue' };
  const assigned = today.find((o) => o.status === 'assigned');
  if (assigned) return { order: assigned, action: 'start' };
  if (today[0]) return { order: today[0], action: today[0].status === 'on_hold' ? 'resume' : 'view' };
  if (data?.nextVisit) return { order: data.nextVisit, action: 'view' };
  return null;
}

export function checklistProgress(list) {
  const items = Array.isArray(list) ? list : [];
  const done = items.filter((i) => i.done).length;
  return { done, total: items.length, percent: items.length ? Math.round((done / items.length) * 100) : 0 };
}

/** The order's unit, but only when it is currently critical (drives the top alert). */
export function criticalEquipment(order, equipmentList) {
  const id = order?.equipment?.id;
  if (id === undefined || id === null || !Array.isArray(equipmentList)) return null;
  const unit = equipmentList.find((e) => String(e.id) === String(id));
  return unit && unit.temperatureStatus === 'critical' ? unit : null;
}

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Case and accent-insensitive search over the given fields; blank query keeps everything. */
export function filterByQuery(rows, query, fields) {
  const q = fold(query).trim();
  if (!q) return rows;
  return rows.filter((r) => fields.some((f) => fold(r[f]).includes(q)));
}

/** "ana.tecnica@demo.local" -> "Ana" for the header greeting. */
export function firstName(username) {
  const first = String(username ?? '').split('@')[0].split(/[._\s-]+/)[0];
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : '';
}
