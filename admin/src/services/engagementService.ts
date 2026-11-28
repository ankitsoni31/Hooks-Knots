import api from './api';

export interface AdminReview {
    id: number;
    product_id: number;
    product_name: string;
    product_slug: string;
    reviewer_name: string;
    reviewer_email: string;
    reviewer_location: string | null;
    rating: number;
    title: string | null;
    comment: string;
    photo_path: string | null;
    is_verified_buyer: boolean | number;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    created_at: string;
}

export interface AdminInquiry {
    id: number;
    name: string;
    email: string;
    phone: string;
    occasion: string | null;
    product_interest: string | null;
    estimated_quantity: number;
    budget_range: string | null;
    needed_by_date: string | null;
    notes: string;
    status: 'NEW' | 'IN_PROGRESS' | 'QUOTED' | 'CLOSED';
    admin_notes: string | null;
    created_at: string;
}

export async function fetchAdminReviews(params: Record<string, unknown>) {
    const res = await api.get('/admin/reviews', { params });
    return res.data.data as {
        items: AdminReview[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
    };
}

export async function updateAdminReviewStatus(id: number, status: 'APPROVED' | 'REJECTED') {
    const res = await api.put(`/admin/reviews/${id}/status`, { status });
    return res.data.data;
}

export async function deleteAdminReview(id: number) {
    const res = await api.delete(`/admin/reviews/${id}`);
    return res.data;
}

export async function fetchAdminInquiries(params: Record<string, unknown>) {
    const res = await api.get('/admin/inquiries', { params });
    return res.data.data as {
        items: AdminInquiry[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
    };
}

export async function updateAdminInquiryStatus(
    id: number,
    status: 'NEW' | 'IN_PROGRESS' | 'QUOTED' | 'CLOSED',
    admin_notes?: string
) {
    const res = await api.put(`/admin/inquiries/${id}/status`, { status, admin_notes });
    return res.data.data;
}
