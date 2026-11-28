import { z } from 'zod';

export const createCategorySchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(150, 'Name is too long'),
    description: z.string().optional().nullable(),
    status: z.enum(['active', 'inactive']).default('active'),
    image_url: z.string().trim().max(1024).optional().nullable(),
});

export const updateCategorySchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(150, 'Name is too long').optional(),
    description: z.string().optional().nullable(),
    status: z.enum(['active', 'inactive']).optional(),
    image_url: z.string().trim().max(1024).optional().nullable(),
    remove_image: z.preprocess(
        (val) => val === true || val === 'true' || val === '1',
        z.boolean()
    ).optional(),
});
