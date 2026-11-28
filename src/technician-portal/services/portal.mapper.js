export const technicianPortalPaths = {
  dashboard: '/technician/me/dashboard',
  workOrders: '/technician/me/work-orders',
  equipment: '/technician/me/equipment',
  inventory: '/technician/me/inventory',
  history: '/technician/me/history'
};

/** The backend checklist ids are numbers; ids that came back through the DOM as numeric strings go out as numbers again. */
export const checklistPatch = list => (list || []).map(({ id, done }) => ({ id: typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : id, done }));
