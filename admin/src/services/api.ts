import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
    withCredentials: true,
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('admin_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export function resolveAdminAssetUrl(assetUrl?: string | null): string | null {
    if (!assetUrl) return null;
    if (
        assetUrl.startsWith('http://') ||
        assetUrl.startsWith('https://') ||
        assetUrl.startsWith('data:') ||
        assetUrl.startsWith('blob:')
    ) {
        return assetUrl;
    }
    const apiBase = ((import.meta as any).env?.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
    return `${apiBase}${assetUrl.startsWith('/') ? '' : '/'}${assetUrl}`;
}

export default api;
