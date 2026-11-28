import api, { resolveAdminAssetUrl } from './api';

export interface InstagramPost {
    id: number;
    image_url: string;
    caption: string | null;
    post_url: string | null;
    likes: number;
    display_order: number;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export const resolveInstagramImageUrl = resolveAdminAssetUrl;

export async function fetchInstagramPosts() {
    const res = await api.get('/admin/instagram');
    return res.data.data as InstagramPost[];
}

export async function createInstagramPost(data: FormData) {
    const res = await api.post('/admin/instagram', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data as InstagramPost;
}

export async function updateInstagramPost(id: number, data: FormData) {
    const res = await api.put(`/admin/instagram/${id}`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data as InstagramPost;
}

export async function deleteInstagramPost(id: number) {
    const res = await api.delete(`/admin/instagram/${id}`);
    return res.data.data;
}
