import { Request, Response } from 'express';
import { z } from 'zod';
import { successResponse, errorResponse } from '../utils/response.js';
import { createContactMessage } from '../services/contactService.js';

const contactSchema = z.object({
    name: z.string().trim().min(2, 'Full name is required (at least 2 characters)').max(150),
    email: z.string().trim().email('Please enter a valid email address').max(255),
    subject: z.string().trim().min(2, 'Subject is required').max(255),
    message: z.string().trim().min(10, 'Message must be at least 10 characters').max(5000),
});

export async function submitContactMessage(req: Request, res: Response) {
    try {
        const data = contactSchema.parse(req.body);
        const created = await createContactMessage(data);
        return successResponse(
            res,
            created,
            'Thank you for your message! We will get back to you soon.',
            201
        );
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        console.error('[submitContactMessage] Error:', error);
        return errorResponse(res, 'Failed to send message. Please try again later.', 500);
    }
}
