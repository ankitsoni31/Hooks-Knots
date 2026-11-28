import { Request, Response } from 'express';
import { z } from 'zod';
import { successResponse, errorResponse } from '../utils/response.js';
import * as reviewService from '../services/reviewService.js';
import * as productService from '../services/productService.js';
import { detectValidatedImageFormat } from '../middleware/upload.middleware.js';

const submitReviewSchema = z.object({
    reviewer_name: z.string().trim().min(2, 'Please enter your name').max(120),
    reviewer_email: z.string().trim().email('Please enter a valid email address').max(255),
    reviewer_location: z.string().trim().max(120).optional(),
    rating: z.coerce.number().int().min(1, 'Rating must be 1 to 5 stars').max(5, 'Rating must be 1 to 5 stars'),
    title: z.string().trim().max(180).optional(),
    comment: z.string().trim().min(8, 'Review must be at least 8 characters').max(2000),
});

const updateStatusSchema = z.object({
    status: z.enum(['APPROVED', 'REJECTED']),
});

export async function getProductReviews(req: Request, res: Response) {
    try {
        const product = await productService.getProductByIdOrSlug(req.params.id);
        if (!product || product.status !== 'active') {
            return errorResponse(res, 'Product not found', 404);
        }
        const data = await reviewService.listApprovedProductReviews(product.id);
        return successResponse(res, data);
    } catch {
        return errorResponse(res, 'Failed to fetch product reviews', 500);
    }
}

export async function getFeaturedReviews(req: Request, res: Response) {
    try {
        const limit = Math.min(12, Math.max(1, parseInt(req.query.limit as string, 10) || 6));
        const items = await reviewService.listFeaturedReviews(limit);
        return successResponse(res, items);
    } catch {
        return errorResponse(res, 'Failed to fetch reviews', 500);
    }
}

export async function submitProductReview(req: Request, res: Response) {
    try {
        const product = await productService.getProductByIdOrSlug(req.params.id);
        if (!product || product.status !== 'active') {
            return errorResponse(res, 'Product not found', 404);
        }

        const parsed = submitReviewSchema.parse(req.body);
        let photoPath: string | null = null;

        if (req.file && req.file.buffer) {
            const validated = detectValidatedImageFormat(req.file.buffer, req.file.mimetype);
            if (!validated) {
                return errorResponse(res, 'Invalid photo. Only JPEG, JPG, PNG, or WEBP images are accepted.', 400);
            }
            photoPath = await reviewService.savePublicReviewPhoto(req.file.buffer, validated.ext);
        }

        const authUser = (req as any).user as { id: number } | undefined;
        const created = await reviewService.createProductReview({
            productId: product.id,
            customerId: authUser?.id ?? null,
            reviewerName: parsed.reviewer_name,
            reviewerEmail: parsed.reviewer_email,
            reviewerLocation: parsed.reviewer_location,
            rating: parsed.rating,
            title: parsed.title,
            comment: parsed.comment,
            photoPath,
        });

        return successResponse(
            res,
            created,
            'Thank you! Your review has been submitted and will appear once approved by our team.',
            201
        );
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        console.error('[submitProductReview] Error:', error);
        return errorResponse(res, 'Failed to submit review', 500);
    }
}

export async function listAdminReviews(req: Request, res: Response) {
    try {
        const page = parseInt(req.query.page as string, 10) || 1;
        const limit = parseInt(req.query.limit as string, 10) || 20;
        const status = req.query.status as string | undefined;
        const search = req.query.search as string | undefined;
        const result = await reviewService.adminListReviews({ page, limit, status, search });
        return successResponse(res, result);
    } catch {
        return errorResponse(res, 'Failed to fetch reviews', 500);
    }
}

export async function moderateReview(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) return errorResponse(res, 'Invalid review ID', 400);
        const { status } = updateStatusSchema.parse(req.body);
        const updated = await reviewService.adminUpdateReviewStatus(id, status);
        if (!updated) return errorResponse(res, 'Review not found', 404);
        return successResponse(res, { id, status }, `Review ${status.toLowerCase()} successfully`);
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        return errorResponse(res, 'Failed to update review', 500);
    }
}

export async function removeReview(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) return errorResponse(res, 'Invalid review ID', 400);
        const deleted = await reviewService.adminDeleteReview(id);
        if (!deleted) return errorResponse(res, 'Review not found', 404);
        return successResponse(res, null, 'Review deleted');
    } catch {
        return errorResponse(res, 'Failed to delete review', 500);
    }
}
