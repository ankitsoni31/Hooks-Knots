import api, { resolveAdminAssetUrl } from './api';

export interface Category {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    image_url: string | null;
    status: 'active' | 'inactive';
    created_at: string;
    updated_at: string;
}

export const resolveCategoryImageUrl = resolveAdminAssetUrl;

export async function fetchCategories() {
    const res = await api.get('/admin/categories');
    return res.data.data as Category[];
}

export async function createCategory(data: FormData | Partial<Category>) {
    const res = await api.post(
        '/admin/categories',
        data,
        data instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined
    );
    return res.data.data as Category;
}

export async function updateCategory(id: number, data: FormData | Partial<Category>) {
    const res = await api.put(
        `/admin/categories/${id}`,
        data,
        data instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined
    );
    return res.data.data as Category;
}

export async function deleteCategory(id: number) {
    const res = await api.delete(`/admin/categories/${id}`);
    return res.data.data;
}
