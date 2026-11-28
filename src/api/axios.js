import axios from "axios";
import { API_BASE, clearSession, getRefreshToken, getValidToken, refreshSession } from "../utils/auth";

const api = axios.create({
    baseURL: API_BASE,
});

// attach a fresh access token (refreshed first if it is about to expire)
api.interceptors.request.use(async (config) => {
    const token = await getValidToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// on 401, refresh once and retry; if that fails the login is over
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const original = error.config;
        if (error.response?.status === 401 && original && !original._retried) {
            original._retried = true;
            const fresh = getRefreshToken() ? await refreshSession() : null;
            if (fresh) {
                original.headers.Authorization = `Bearer ${fresh}`;
                return api(original);
            }
            clearSession();
            window.location.assign("/login");
        }
        return Promise.reject(error);
    }
);

export default api;
