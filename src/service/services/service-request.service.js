import httpInstance from "../../shared/http.instance.js";
import { ServiceRequest } from "../models/service-request.entity.js";
import { serviceRequestListParams, serviceRequestFromApi } from "./service-request.mapper.js";
import { idempotencyConfig, refetchOn409 } from "../../shared/api-contract.js";

/**
 * @class ServiceRequestService
 * @description Service class for handling service request operations using HTTP requests
 */
export class ServiceRequestService {
    constructor() {
        this.baseUrl = '/service-requests';
    }

    /**
     * Fetches one page of the caller's service requests ({status, equipmentId, page, pageSize})
     * @returns {Promise} A promise resolving to an array of service requests
     */
    getAll(options = {}) {
        // caller-scoped by the token; X-Total-Count carries the full size (see totalCount in shared/api-contract.js)
        return httpInstance.get(this.baseUrl, { params: serviceRequestListParams(options) });
    }

    /**
     * Fetches a specific service request by ID
     * @param {number|string} id - The ID of the service request to retrieve
     * @returns {Promise} A promise resolving to a service request object
     */
    getById(id) {
        return httpInstance.get(`${this.baseUrl}/${id}`);
    }

    /**
     * Sends a request to create a new service request
     * @param {Object} requestData - The data of the service request to be created
     * @returns {Promise} A promise resolving to the created service request
     */
    createRequest(requestData, { idempotencyKey } = {}) {
        // If it's a ServiceRequest instance, convert to API format
        const payload = requestData instanceof ServiceRequest
            ? requestData.toApiFormat()
            : requestData;

        // clientId is ignored by the backend (the owner profile comes from the token)
        return httpInstance.post(this.baseUrl, payload, idempotencyKey ? idempotencyConfig(idempotencyKey) : undefined);
    }

    /**
     * Updates an existing service request
     * @param {number|string} id - The ID of the service request to update
     * @param {Object} requestData - The updated data for the service request
     * @returns {Promise} A promise resolving to the updated service request
     */
    updateRequest(id, requestData) {
        // If it's a ServiceRequest instance, convert to API format
        const payload = requestData instanceof ServiceRequest
            ? requestData.toApiFormat()
            : requestData;

        return httpInstance.put(`${this.baseUrl}/${id}`, payload);
    }

    /**
     * Assign a technician to a service request
     * @param {number|string} serviceRequestId - The ID of the service request
     * @param {number} technicianId - The ID of the technician to assign
     * @returns {Promise} A promise resolving to the updated service request
     */
    assignTechnician(serviceRequestId, technicianId) {
        return httpInstance.put(
            `${this.baseUrl}/${serviceRequestId}/assign-technician`,
            { technicianId }
        );
    }

    /**
     * Add customer feedback rating to a service request
     * @param {number|string} serviceRequestId - The ID of the service request
     * @param {number} rating - Rating value (1-5)
     * @returns {Promise} A promise resolving to the updated service request
     */
    addFeedback(serviceRequestId, rating) {
        return httpInstance.put(
            `${this.baseUrl}/${serviceRequestId}/feedback`,
            { rating }
        );
    }

    /**
     * Reject a pending service request
     * @param {number|string} serviceRequestId - The ID of the service request
     * @returns {Promise} A promise resolving to the updated service request
     */
    rejectRequest(serviceRequestId) {
        return httpInstance.put(`${this.baseUrl}/${serviceRequestId}/reject`, undefined, refetchOn409());
    }

    /**
     * Cancel a service request
     * @param {number|string} serviceRequestId - The ID of the service request
     * @returns {Promise} A promise resolving to the updated service request
     */
    cancelRequest(serviceRequestId) {
        return httpInstance.put(`${this.baseUrl}/${serviceRequestId}/cancel`, undefined, refetchOn409());
    }

    /**
     * Deletes a service request by ID
     * @param {number|string} id - The ID of the service request to delete
     * @returns {Promise} A promise resolving when the service request is deleted
     */
    deleteRequest(id) {
        return httpInstance.delete(`${this.baseUrl}/${id}`);
    }

    /** @param {string} status snake_case status (pending, in_progress...) */
    getByStatus(status, options = {}) {
        return this.getAll({ ...options, status });
    }

    /** equipmentId is the only entity filter the backend honours (userId / companyId come from the token). */
    getByEquipment(equipmentId, options = {}) {
        return this.getAll({ ...options, equipmentId });
    }

    /**
     * Maps raw API response data to ServiceRequest entity instances
     * @param {Array|Object} data - Raw response data from the API
     * @returns {Array<ServiceRequest>|ServiceRequest} A mapped service request instance or array
     */
    mapServiceRequests(data) {
        if (Array.isArray(data)) return data.map(item => new ServiceRequest(serviceRequestFromApi(item)));
        return new ServiceRequest(serviceRequestFromApi(data));
    }

    /** Backend accepts only `rejected` and `cancelled` here (use reject/cancel); resolving has no endpoint (see capabilities.js). */
    updateStatus(serviceRequestId, newStatus) {
        return httpInstance.put(
            `${this.baseUrl}/${serviceRequestId}/status`,
            { newStatus },
            refetchOn409()
        );
    }

}