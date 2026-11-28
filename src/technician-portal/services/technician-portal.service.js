import httpInstance from '../../shared/http.instance.js';
import authService from '../../iam/services/auth.service.js';
import { technicianPortalPaths as paths, checklistPatch } from './portal.mapper.js';
import { workOrderFromApi } from '../../field-operations/services/work-order.mapper.js';

/**
 * @class TechnicianPortalService
 * @description Everything the technician shell needs. The backend identifies the technician from the Bearer token,
 * so there are no ids in these URLs (lowkey the nicest part of the contract).
 */
class TechnicianPortalService {
    getDashboard() { return httpInstance.get(paths.dashboard).then(r => r.data); }

    /** @param {string} [status] work order status, or 'all' / empty for everything */
    getWorkOrders(status = '') {
        return httpInstance.get(paths.workOrders, { params: status && status !== 'all' ? { status } : {} }).then(r => r.data.map(workOrderFromApi));
    }

    /** The list endpoint is tiny, so the detail page just picks its order from it. */
    async getWorkOrder(id) {
        const orders = await this.getWorkOrders();
        return orders.find(o => String(o.id) === String(id)) || null;
    }

    /** @param {{status?: string, technicianNotes?: string, resolutionDetails?: string, checklist?: {id: string, done: boolean}[]}} payload */
    updateWorkOrder(id, payload) {
        const body = payload.checklist ? { ...payload, checklist: checklistPatch(payload.checklist) } : payload;
        return httpInstance.patch(`${paths.workOrders}/${id}`, body).then(r => workOrderFromApi(r.data));
    }

    getEquipment() { return httpInstance.get(paths.equipment).then(r => r.data); }
    getInventory() { return httpInstance.get(paths.inventory).then(r => r.data); }
    getHistory() { return httpInstance.get(paths.history).then(r => r.data); }

    /** GET /users/{id}: technician-shaped profile. */
    getProfile() {
        const user = authService.getCurrentUser();
        return authService.getUserProfile(user?.id);
    }
}

export default new TechnicianPortalService();
