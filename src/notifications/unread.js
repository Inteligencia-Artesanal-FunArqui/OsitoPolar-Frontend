import { reactive } from 'vue';

/** Tiny shared store so the navbar bell and the notifications page agree on the unread count. */
export const unread = reactive({ count: 0 });

export function setUnread(n) {
  unread.count = Math.max(0, Number(n) || 0);
}

/** Fetch and publish the count; failures keep the previous value (the bell is not worth an error). */
export async function refreshUnread(service, userId) {
  // never fall back to another account's inbox
  if (!userId) {
    setUnread(0);
    return;
  }
  try {
    if (typeof service.getUnreadCount === 'function') {
      setUnread(await service.getUnreadCount());
      return;
    }
    const list = await service.getAllForUser(userId);
    setUnread(list.filter((n) => n.isUnread()).length);
  } catch {
    /* keep last known count */
  }
}
