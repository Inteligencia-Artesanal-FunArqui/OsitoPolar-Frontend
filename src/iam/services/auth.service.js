import httpInstance from "../../shared/http.instance.js";
import { AuthResponse } from '../models/auth-response.entity';
import { idempotencyConfig, newIdempotencyKey } from '../../shared/api-contract.js';
import { registrationCheckoutPayload, checkoutOutcome, completeRegistrationPayload, completeRegistrationOutcome } from './registration.mapper.js';
import { classifySignIn, verifyPayload, setupInfo, statusInfo } from './two-factor.flow.js';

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
        const outcome = await this.signInStep(username, password);
        if (outcome.kind !== 'session') throw new Error('Two-factor verification required: use signInStep');
        return outcome.session;
    }

    /**
     * Sign-in step 1 with 2FA awareness. Resolves to the session, or to a pending step:
     * `{ kind: 'session', session }` | `{ kind: 'verify'|'setup', username, challengeToken, ... }`.
     */
    async signInStep(username, password) {
        if (!username?.trim() || !password?.trim()) {
            throw new Error('Username and password are required');
        }
        const response = await httpInstance.post(`${this._authEndpoint}/sign-in`, { username: username.trim(), password });
        const outcome = classifySignIn(response.data);
        return outcome.kind === 'session' ? { kind: 'session', session: this._completeSession(response.data) } : outcome;
    }

    /** POST /authentication/verify-2fa (anonymous): code step for sign-in and for first-time setup. Saves the session. */
    async verifyTwoFactor({ username, code, challengeToken }) {
        const response = await httpInstance.post(`${this._authEndpoint}/verify-2fa`, verifyPayload({ username, code, challengeToken }));
        return this._completeSession(response.data);
    }

    /** GET /authentication/2fa-status (authenticated) -> { enabled, configured } */
    async getTwoFactorStatus() {
        const response = await httpInstance.get(`${this._authEndpoint}/2fa-status`);
        return statusInfo(response.data);
    }

    /** POST /authentication/initiate-2fa (authenticated) -> { qrCodeDataUrl, manualKey, rawKey } */
    async initiateTwoFactor(username) {
        const response = await httpInstance.post(`${this._authEndpoint}/initiate-2fa`, { username });
        return setupInfo(response.data);
    }

    /** POST /authentication/enable-2fa (authenticated): the code proves the authenticator is set up. */
    async enableTwoFactor(username, code) {
        await httpInstance.post(`${this._authEndpoint}/enable-2fa`, { username, code });
    }

    /** POST /authentication/disable-2fa (authenticated). The backend validates the current `code` before turning 2FA off. */
    async disableTwoFactor(username, code) {
        await httpInstance.post(`${this._authEndpoint}/disable-2fa`, { username, code });
    }

    _completeSession(data) {
        const authResponse = new AuthResponse(data);
        if (authResponse.token) {
            this._saveAuthData(authResponse);
        }
        return authResponse;
    }

    /**
     * Registration step 1: the chosen plan starts a Stripe checkout; nothing is created until it is paid.
     * @returns {Promise<{kind: 'checkout', url: string, sessionId?: string}|{kind: 'invalid'}>}
     */
    async createRegistrationCheckout({ planId, userType, origin = window.location.origin }) {
        const response = await httpInstance.post(`${this._authEndpoint}/create-registration-checkout`, registrationCheckoutPayload({ planId, userType, origin }));
        return checkoutOutcome(response.data);
    }

    /**
     * Registration step 2, after paying: the backend creates the user + profile (idempotent per Stripe session, so the
     * same Idempotency-Key makes a retry replay instead of duplicating). A returned token signs the user in.
     * @returns {Promise<{kind: 'session', session: AuthResponse}|{kind: 'created', username: string, userType: string, temporaryPassword: string}|{kind: 'invalid'}>}
     */
    async completeRegistration({ sessionId, account, password }, idempotencyKey = newIdempotencyKey()) {
        const response = await httpInstance.post(`${this._authEndpoint}/complete-registration`,
            completeRegistrationPayload({ sessionId, account, password }), idempotencyConfig(idempotencyKey));
        const outcome = completeRegistrationOutcome(response.data);
        return outcome.kind === 'session' ? { kind: 'session', session: this._completeSession(outcome.session) } : outcome;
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