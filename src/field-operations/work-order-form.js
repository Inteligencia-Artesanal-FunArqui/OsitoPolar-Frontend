/** Required fields still empty on each wizard step, as `workOrders.form.*` i18n keys. Pure, so node can test it. */
const REQUIRED = {
  1: [['title', 'title'], ['description', 'description'], ['issueDetails', 'issueDetails']],
  2: [['equipmentId', 'selectEquipment'], ['serviceType', 'serviceType'], ['scheduledDate', 'scheduledDate'], ['timeSlot', 'availableTimeSlot'], ['priority', 'priority']]
};

export function missingFields(step, data = {}) {
  return (REQUIRED[step] || []).filter(([field]) => !data[field]).map(([, key]) => key);
}
