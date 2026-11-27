import httpInstance from "../../shared/http.instance.js";
import { RentalRequest } from "../models/rental-request.entity.js";
import { RENTAL_PATHS, rentalRequestToApi, checkoutRedirectOf, myRentalsFromApi } from "./rental.mapper.js";
import { idempotencyConfig, refetchOn409 } from "../../shared/api-contract.js";

/**
 * @class RentalRequestService
 * @description Service for managing rental requests
 */
export class RentalRequestService {
    /**
     * Pay-first rental: POST /rental-equipment/request answers the Stripe checkout URL (nothing is stored as a draft).
     * @param {{equipmentId: number|string, months: number, successUrl: string, cancelUrl: string}} params
     * @param {{idempotencyKey?: string, demoExtras?: Object}} [options] demoExtras are only meaningful to the demo adapter
     * @returns {Promise<{redirect: string|null, simulated: boolean, data: Object}>}
     */
    async requestRental(params, { idempotencyKey, demoExtras } = {}) {
        const response = await httpInstance.post(RENTAL_PATHS.request, rentalRequestToApi(params, { demoExtras }), idempotencyKey ? idempotencyConfig(idempotencyKey) : undefined);
        return { ...checkoutRedirectOf(response.data), data: response.data };
    }

    /**
     * "My requests" = equipment the caller already rents (GET /rental-equipment/requests/mine, status 'active').
     * @returns {Promise<Array>}
     */
    async getMyRentals() {
        const response = await httpInstance.get(RENTAL_PATHS.mine);
        return myRentalsFromApi(response.data);
    }

    /**
     * Create new rental request (DEMO ONLY draft flow: no backend endpoint, see capabilities.js)
     * @param {Object} requestData - Request data
     * @returns {Promise} Promise that resolves to created request
     */
    createRentalRequest(requestData) {
        return httpInstance.post('/rentalRequests', requestData);
    }

    /**
     * Get user's rental requests (DEMO ONLY legacy collection; real mode uses getMyRentals)
     * @param {string} userId - User ID
     * @returns {Promise} Promise that resolves to requests
     */
    getUserRentalRequests(userId) {
        return httpInstance.get('/rentalRequests', { params: { userId } });
    }

    /**
     * Update rental request
     * @param {string} requestId - Request ID
     * @param {Object} updates - Updates to apply
     * @returns {Promise} Promise that resolves to updated request
     */
    updateRentalRequest(requestId, updates) {
        return httpInstance.put(`/rentalRequests/${requestId}`, updates);
    }

    /**
     * Submit request for approval
     * @param {string} requestId - Request ID
     * @returns {Promise} Promise that resolves to submitted request
     */
    submitRentalRequest(requestId) {
        // For json-server, just update the status
        return httpInstance.patch(`/rentalRequests/${requestId}`, {
            status: 'submitted',
            updatedAt: new Date().toISOString()
        }, refetchOn409());
    }

    /**
     * Cancel rental request
     * @param {string} requestId - Request ID
     * @returns {Promise} Promise that resolves to cancelled request
     */
    cancelRentalRequest(requestId) {
        // For json-server, just update the status
        return httpInstance.patch(`/rentalRequests/${requestId}`, {
            status: 'cancelled',
            updatedAt: new Date().toISOString()
        }, refetchOn409());
    }

    /**
     * Map API response to RentalRequest entities
     * @param {Array} data - Raw API data
     * @returns {Array<RentalRequest>} Array of mapped entities
     */
    mapRentalRequests(data) {
        return data.map(item => new RentalRequest(item));
    }
}