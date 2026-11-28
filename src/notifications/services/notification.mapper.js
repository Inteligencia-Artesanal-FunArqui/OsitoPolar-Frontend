import { pageParams } from '../../shared/api-contract.js';

export const NOTIFICATIONS_PATH = '/notifications';
export const notificationListParams = ({ page, pageSize } = {}) => pageParams(page, pageSize);

/** Backend shape {message, description, isRead, status:'read'|'unread', timestamp,...} -> Notification input. */
export function notificationFromApi(item = {}) {
  const status = item.isRead === true ? 'read' : item.isRead === false ? 'unread' : (item.status === 'read' ? 'read' : 'unread');
  return { ...item, description: item.description || item.message || '', status };
}
