import api from './api';

export type AnnouncementBarStyle = 'charcoal' | 'violet' | 'gold' | 'sage';

export interface Announcement {
    id: number;
    message: string;
    link_url: string | null;
    coupon_code: string | null;
    display_order: number;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface AnnouncementsResponse {
    items: Announcement[];
    bar_style: AnnouncementBarStyle;
}

export interface AnnouncementPayload {
    message: string;
    link_url?: string | null;
    coupon_code?: string | null;
    display_order?: number;
    is_active?: boolean;
}

export async function fetchAnnouncements(): Promise<AnnouncementsResponse> {
    const res = await api.get('/admin/announcements');
    return res.data.data as AnnouncementsResponse;
}

export async function updateAnnouncementBarStyle(bar_style: AnnouncementBarStyle): Promise<AnnouncementBarStyle> {
    const res = await api.put('/admin/announcements/settings', { bar_style });
    return res.data.data.bar_style as AnnouncementBarStyle;
}

export async function createAnnouncement(payload: AnnouncementPayload): Promise<Announcement> {
    const res = await api.post('/admin/announcements', payload);
    return res.data.data as Announcement;
}

export async function updateAnnouncement(id: number, payload: Partial<AnnouncementPayload>): Promise<Announcement> {
    const res = await api.put(`/admin/announcements/${id}`, payload);
    return res.data.data as Announcement;
}

export async function deleteAnnouncement(id: number): Promise<void> {
    await api.delete(`/admin/announcements/${id}`);
}
