import { Request, Response } from 'express';
import { successResponse, errorResponse } from '../utils/response.js';
import * as instagramService from '../services/instagramService.js';
import {
    createInstagramPostSchema,
    updateInstagramPostSchema,
} from '../validators/instagramValidator.js';
import { detectValidatedImageFormat } from '../middleware/upload.middleware.js';

export async function listPublicInstagramPosts(_req: Request, res: Response) {
    try {
        const posts = await instagramService.listInstagramPosts(false);
        return successResponse(res, posts);
    } catch {
        return errorResponse(res, 'Failed to fetch Instagram gallery', 500);
    }
}

export async function listAdminInstagramPosts(_req: Request, res: Response) {
    try {
        const posts = await instagramService.listInstagramPosts(true);
        return successResponse(res, posts);
    } catch {
        return errorResponse(res, 'Failed to fetch Instagram gallery', 500);
    }
}

export async function createAdminInstagramPost(req: Request, res: Response) {
    let uploadedImageUrl: string | null = null;
    try {
        const validated = createInstagramPostSchema.parse(req.body);

        if (req.file?.buffer) {
            const format = detectValidatedImageFormat(req.file.buffer);
            if (!format) {
                return errorResponse(
                    res,
                    'Invalid image file. Only JPEG, JPG, PNG, or WEBP images are allowed.',
                    400
                );
            }
            uploadedImageUrl = await instagramService.saveInstagramImageFile(
                req.file.buffer,
                format.ext
            );
        }

        const finalImageUrl = uploadedImageUrl || validated.image_url || '';
        if (!finalImageUrl) {
            return errorResponse(res, 'Please upload an image or provide an image URL.', 400);
        }

        const created = await instagramService.createInstagramPost({
            image_url: finalImageUrl,
            caption: validated.caption,
            post_url: validated.post_url,
            likes: validated.likes,
            display_order: validated.display_order,
            is_active: validated.is_active,
        });
        return successResponse(res, created, 'Instagram post added successfully', 201);
    } catch (error: any) {
        if (uploadedImageUrl) {
            await instagramService.removeInstagramImageFile(uploadedImageUrl);
        }
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        return errorResponse(res, 'Failed to create Instagram post', 500);
    }
}

export async function updateAdminInstagramPost(req: Request, res: Response) {
    let uploadedImageUrl: string | null = null;
    try {
        const id = parseInt(req.params.id, 10);
        if (!Number.isFinite(id)) {
            return errorResponse(res, 'Invalid post ID', 400);
        }

        const validated = updateInstagramPostSchema.parse(req.body);

        if (req.file?.buffer) {
            const format = detectValidatedImageFormat(req.file.buffer);
            if (!format) {
                return errorResponse(
                    res,
                    'Invalid image file. Only JPEG, JPG, PNG, or WEBP images are allowed.',
                    400
                );
            }
            uploadedImageUrl = await instagramService.saveInstagramImageFile(
                req.file.buffer,
                format.ext
            );
        }

        const updated = await instagramService.updateInstagramPost(id, {
            ...validated,
            ...(uploadedImageUrl ? { image_url: uploadedImageUrl } : {}),
        });
        if (!updated) {
            if (uploadedImageUrl) {
                await instagramService.removeInstagramImageFile(uploadedImageUrl);
            }
            return errorResponse(res, 'Instagram post not found', 404);
        }
        return successResponse(res, updated, 'Instagram post updated successfully');
    } catch (error: any) {
        if (uploadedImageUrl) {
            await instagramService.removeInstagramImageFile(uploadedImageUrl);
        }
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        return errorResponse(res, 'Failed to update Instagram post', 500);
    }
}

export async function deleteAdminInstagramPost(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (!Number.isFinite(id)) {
            return errorResponse(res, 'Invalid post ID', 400);
        }
        const deleted = await instagramService.deleteInstagramPost(id);
        if (!deleted) {
            return errorResponse(res, 'Instagram post not found', 404);
        }
        return successResponse(res, null, 'Instagram post deleted successfully');
    } catch {
        return errorResponse(res, 'Failed to delete Instagram post', 500);
    }
}
