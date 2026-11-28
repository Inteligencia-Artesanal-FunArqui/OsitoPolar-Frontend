import axios from 'axios';
import { createDemoAdapter, resetDemoState } from '../demo/mock-api.mjs';
import authService from "../iam/services/auth.service.js";
import { parseProblem, sessionAction } from './api-contract.js';

const demoMode = import.meta.env.VITE_DEMO_MODE === 'true';
let demoStorage;
if (demoMode) { try { demoStorage = window.localStorage; } catch { /* Use memory when storage is blocked. */ } }

// demo helper: run ositopolarDemo.reset() in the browser console to restore the seed data
if (demoMode && typeof window !== 'undefined') {
    window.ositopolarDemo = { reset() { resetDemoState(demoStorage); window.location.reload(); } };
}

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';
const httpInstance = axios.create({
    baseURL: baseURL,
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    },
    ...(demoMode ? { adapter: createDemoAdapter({ storage: demoStorage }) } : {}),
    timeout: 10000
});

httpInstance.interceptors.request.use(
    (config) => {
        const token = authService.getToken();
        if (token) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }
        return config;
    }
);

// One place for failures: problem+json (title/detail/status) is parsed once and attached to the error as
// `error.problem`; the shell (App.vue) listens to `api-problem` for the cross-cutting reactions
// (401 -> sign out + redirect, 409 on writes -> warning + refetch, 429 -> Retry-After).
httpInstance.interceptors.response.use(
    (response) => response,
    (error) => {
        error.problem = parseProblem(error);
        const action = sessionAction(error, error.config);
        if (action && typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('api-problem', { detail: { action, problem: error.problem, error } }));
        }
        return Promise.reject(error);
    }
);

export default httpInstance;
