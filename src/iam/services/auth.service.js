import httpInstance from "../../shared/http.instance.js";
import { AuthResponse } from '../models/auth-response.entity';
import { signUpPayload, signUpOutcome } from './auth.mapper.js';

const authStorageKey = key => import.meta.env.VITE_DEMO_MODE === 'true'
    ? `ositopolar-vue-demo-${key}`
    : key;

/**
 * @class AuthService
 * @description Service for handling authentication operations
 */
class AuthService {
    constructor() {
        this._authEndpoint = '/authentication';
        this._usersEndpoint = '/users';
    }

    /**
     * Sign in a user
     * @param {string} username
     * @param {string} password
     * @returns {Promise<AuthResponse>}
     */
    async signIn(username, password) {
        if (!username?.trim() || !password?.trim()) {
            throw new Error('Username and password are required');
        }

        const response = await httpInstance.post(`${this._authEndpoint}/sign-in`, {
            username: username.trim(),
            password
        });

        const authResponse = new AuthResponse(response.data);

        if (authResponse.token) {
            this._saveAuthData(authResponse);
        }

        return authResponse;
    }

    /**
     * Sign up: registration is paid, so the backend answers with a Stripe checkout URL.
     * @param {{username: string, password: string, planId: number|string, userType: 'Owner'|'Provider', successUrl: string, cancelUrl: string}} data
     * @returns {Promise<{kind: 'checkout', url: string}|{kind: 'created'}>}
     */
    async signUp(data) {
        const response = await httpInstance.post(`${this._authEndpoint}/sign-up`, signUpPayload(data));
        return signUpOutcome(response.data);
    }

    /**
     * Sign out current user
     */
    /** GET /users/{id}: real UserResource (plan, balance, equipment usage). Callers treat failure as optional data. */
    async getUserProfile(id) {
        const response = await httpInstance.get(`${this._usersEndpoint}/${id}`);
        return response.data;
    }

    signOut() {
        localStorage.removeItem(authStorageKey('token'));
        localStorage.removeItem(authStorageKey('user'));
        delete httpInstance.defaults.headers.common['Authorization'];

        // Emit custom event to notify components
        window.dispatchEvent(new CustomEvent('auth-changed'));
    }

    /**
     * Get current authenticated user
     * @returns {AuthResponse|null}
     */
    getCurrentUser() {
        const userStr = localStorage.getItem(authStorageKey('user'));
        return userStr ? new AuthResponse(JSON.parse(userStr)) : null;
    }

    /**
     * Get current token
     * @returns {string|null}
     */
    getToken() {
        return localStorage.getItem(authStorageKey('token'));
    }

    /**
     * Check if user is authenticated
     * @returns {boolean}
     */
    isAuthenticated() {
        return !!this.getToken();
    }

    /**
     * Save authentication data to localStorage
     * @private
     * @param {AuthResponse} authData
     */
    _saveAuthData(authData) {
        localStorage.setItem(authStorageKey('token'), authData.token);
        localStorage.setItem(authStorageKey('user'), JSON.stringify(authData));
        httpInstance.defaults.headers.common['Authorization'] = `Bearer ${authData.token}`;


        window.dispatchEvent(new CustomEvent('auth-changed', {
            detail: authData
        }));
    }
}

export default new AuthService();