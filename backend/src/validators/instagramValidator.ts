import { z } from 'zod';

const optionalHttpUrl = z
    .string()
    .trim()
    .max(512, 'Post URL is too long')
    .refine(
        (val) => !val || val.startsWith('http://') || val.startsWith('https://'),
        'Post URL must start with http:// or https://'
    )
    .optional()
    .nullable();

const optionalImageUrl = z
    .string()
    .trim()
    .max(1024, 'Image URL is too long')
    .refine(
        (val) =>
            !val ||
            val.startsWith('http://') ||
            val.startsWith('https://') ||
            val.startsWith('/uploads/') ||
            val.startsWith('/images/'),
        'Image URL must be an http(s) URL or /uploads/ path'
    )
    .optional()
    .nullable();

const booleanField = z.preprocess((val) => {
    if (val === undefined || val === null || val === '') return undefined;
    if (typeof val === 'boolean') return val;
    if (val === 'true' || val === '1' || val === 1) return true;
    if (val === 'false' || val === '0' || val === 0) return false;
    return val;
}, z.boolean());

export const createInstagramPostSchema = z.object({
    caption: z.string().trim().max(255, 'Caption is too long').optional().nullable(),
    post_url: optionalHttpUrl,
    likes: z.coerce.number().int().min(0, 'Likes must be 0 or more').default(0),
    display_order: z.coerce.number().int().min(0, 'Display order must be 0 or more').default(0),
    is_active: booleanField.optional().default(true),
    image_url: optionalImageUrl,
});

export const updateInstagramPostSchema = z.object({
    caption: z.string().trim().max(255, 'Caption is too long').optional().nullable(),
    post_url: optionalHttpUrl,
    likes: z.coerce.number().int().min(0, 'Likes must be 0 or more').optional(),
    display_order: z.coerce.number().int().min(0, 'Display order must be 0 or more').optional(),
    is_active: booleanField.optional(),
    image_url: optionalImageUrl,
});
