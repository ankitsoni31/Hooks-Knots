import { Request, Response } from 'express';
import { z } from 'zod';
import { successResponse, errorResponse } from '../utils/response.js';
import * as inquiryService from '../services/inquiryService.js';

const createInquirySchema = z.object({
    name: z.string().trim().min(2, 'Your name is required').max(150),
    email: z.string().trim().email('Valid email address is required').max(255),
    phone: z.string().trim().min(7, 'Phone / WhatsApp number is required').max(50),
    occasion: z.string().trim().max(150).optional(),
    product_interest: z.string().trim().max(255).optional(),
    estimated_quantity: z.coerce.number().int().min(1, 'Minimum quantity is 1').max(5000).default(10),
    budget_range: z.string().trim().max(100).optional(),
    needed_by_date: z.string().trim().max(50).optional(),
    notes: z.string().trim().min(10, 'Please share a few details about your custom/bulk request').max(3000),
});

const updateInquirySchema = z.object({
    status: z.enum(['NEW', 'IN_PROGRESS', 'QUOTED', 'CLOSED']),
    admin_notes: z.string().trim().max(2000).optional(),
});

export async function submitBulkInquiry(req: Request, res: Response) {
    try {
        const data = createInquirySchema.parse(req.body);
        const created = await inquiryService.createBulkInquiry(data);
        return successResponse(
            res,
            created,
            'Thank you! Your custom & bulk order inquiry has been received. We will reply within 24 hours.',
            201
        );
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        console.error('[submitBulkInquiry] Error:', error);
        return errorResponse(res, 'Failed to submit inquiry', 500);
    }
}

export async function getAdminInquiries(req: Request, res: Response) {
    try {
        const page = parseInt(req.query.page as string, 10) || 1;
        const limit = parseInt(req.query.limit as string, 10) || 20;
        const status = req.query.status as string | undefined;
        const result = await inquiryService.listBulkInquiries({ page, limit, status });
        return successResponse(res, result);
    } catch {
        return errorResponse(res, 'Failed to fetch inquiries', 500);
    }
}

export async function updateAdminInquiryStatus(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) return errorResponse(res, 'Invalid inquiry ID', 400);
        const parsed = updateInquirySchema.parse(req.body);
        const updated = await inquiryService.updateBulkInquiryStatus(id, parsed.status, parsed.admin_notes);
        if (!updated) return errorResponse(res, 'Inquiry not found', 404);
        return successResponse(res, { id, status: parsed.status }, 'Inquiry updated successfully');
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        return errorResponse(res, 'Failed to update inquiry', 500);
    }
}
