import axios from 'axios';
import { getApiBaseUrl } from '@/lib/utils';

const api = axios.create({
    baseURL: getApiBaseUrl(),
    withCredentials: true,
    timeout: 65000,
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('user_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export default api;

