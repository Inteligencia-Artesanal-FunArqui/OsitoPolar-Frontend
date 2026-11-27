import httpInstance from "../../shared/http.instance.js";
import { totalCount } from "../../shared/api-contract.js";
import { Notification } from "../models/notification.entity.js";
import { NOTIFICATIONS_PATH, notificationFromApi, notificationListParams } from "./notification.mapper.js";

/**
 * @class NotificationService
 * @description HTTP operations for notifications. The backend scopes everything to the caller (token), newest first.
 */
export class NotificationService {
    /**
     * One page of the caller's notifications plus the full size (X-Total-Count).
     * @returns {Promise<{items: Notification[], total: number}>}
     */
    async getPage({ page = 1, pageSize = 50 } = {}) {
        const res = await httpInstance.get(NOTIFICATIONS_PATH, { params: notificationListParams({ page, pageSize }) });
        const items = res.data.map(item => new Notification(notificationFromApi(item)));
        return { items, total: totalCount(res.headers, items.length) };
    }

    /**
     * First page of the caller's notifications (userId is kept for callers, the server ignores it).
     * @returns {Promise<Notification[]>}
     */
    async getAllForUser(_userId, options = {}) {
        return (await this.getPage(options)).items;
    }

    /** GET /notifications/unread-count -> {unreadCount}; counts beyond the first page too. */
    async getUnreadCount() {
        const res = await httpInstance.get(`${NOTIFICATIONS_PATH}/unread-count`);
        return Number(res.data?.unreadCount ?? res.data?.count ?? 0);
    }

    /**
     * Mark a notification as read on the server (PATCH /notifications/{id} {status:'read'}).
     * @param {string|number} notificationId
     * @returns {Promise<Notification>}
     */
    async markAsRead(notificationId) {
        const res = await httpInstance.patch(`${NOTIFICATIONS_PATH}/${notificationId}`, { status: 'read' });
        return new Notification(notificationFromApi(res.data));
    }

    /**
     * Mark every notification of the caller as read with one call (PATCH /notifications/read-all).
     * @param {Array<string|number>} ids only used to report how many failed when the call is rejected
     * @returns {Promise<{failed: number}>}
     */
    async markAllAsRead(ids = []) {
        try {
            await httpInstance.patch(`${NOTIFICATIONS_PATH}/read-all`);
            return { failed: 0 };
        } catch (error) {
            console.warn('Error marking all notifications as read:', error);
            return { failed: ids.length || 1 };
        }
    }
}
