import { Request, Response } from 'express';
import { z } from 'zod';
import { successResponse, errorResponse } from '../utils/response.js';
import * as announcementService from '../services/announcementService.js';

const createSchema = z.object({
    message: z.string().trim().min(2, 'Announcement text is required').max(255),
    link_url: z.string().trim().max(500).optional().nullable(),
    coupon_code: z.string().trim().max(50).optional().nullable(),
    display_order: z.coerce.number().int().min(0).max(999).default(1),
    is_active: z.union([z.boolean(), z.string()]).transform((v) => v === true || v === 'true').default(true),
});

const updateSchema = z.object({
    message: z.string().trim().min(2, 'Announcement text must be at least 2 characters').max(255).optional(),
    link_url: z.string().trim().max(500).optional().nullable(),
    coupon_code: z.string().trim().max(50).optional().nullable(),
    display_order: z.coerce.number().int().min(0).max(999).optional(),
    is_active: z.union([z.boolean(), z.string()]).transform((v) => v === true || v === 'true').optional(),
});

const settingsSchema = z.object({
    bar_style: z.enum(['charcoal', 'violet', 'gold', 'sage']),
});

export async function listPublicAnnouncements(_req: Request, res: Response) {
    try {
        const [items, bar_style] = await Promise.all([
            announcementService.listAnnouncements(false),
            announcementService.getAnnouncementBarStyle(),
        ]);
        return successResponse(res, { items, bar_style });
    } catch {
        return errorResponse(res, 'Failed to fetch announcements', 500);
    }
}

export async function listAdminAnnouncements(_req: Request, res: Response) {
    try {
        const [items, bar_style] = await Promise.all([
            announcementService.listAnnouncements(true),
            announcementService.getAnnouncementBarStyle(),
        ]);
        return successResponse(res, { items, bar_style });
    } catch {
        return errorResponse(res, 'Failed to fetch announcements', 500);
    }
}

export async function updateAdminAnnouncementSettings(req: Request, res: Response) {
    try {
        const parsed = settingsSchema.parse(req.body);
        const bar_style = await announcementService.updateAnnouncementBarStyle(parsed.bar_style);
        return successResponse(res, { bar_style }, 'Announcement bar theme updated');
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        return errorResponse(res, 'Failed to update theme', 500);
    }
}

export async function createAdminAnnouncement(req: Request, res: Response) {
    try {
        const parsed = createSchema.parse(req.body);
        const created = await announcementService.createAnnouncement(parsed);
        return successResponse(res, created, 'Announcement added successfully', 201);
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        return errorResponse(res, 'Failed to create announcement', 500);
    }
}

export async function updateAdminAnnouncement(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (!Number.isFinite(id)) return errorResponse(res, 'Invalid announcement ID', 400);
        const parsed = updateSchema.parse(req.body);
        const updated = await announcementService.updateAnnouncement(id, parsed);
        if (!updated) return errorResponse(res, 'Announcement not found', 404);
        return successResponse(res, updated, 'Announcement updated successfully');
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        return errorResponse(res, 'Failed to update announcement', 500);
    }
}

export async function deleteAdminAnnouncement(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (!Number.isFinite(id)) return errorResponse(res, 'Invalid announcement ID', 400);
        const deleted = await announcementService.deleteAnnouncement(id);
        if (!deleted) return errorResponse(res, 'Announcement not found', 404);
        return successResponse(res, null, 'Announcement deleted successfully');
    } catch {
        return errorResponse(res, 'Failed to delete announcement', 500);
    }
}
