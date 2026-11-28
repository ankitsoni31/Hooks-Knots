import { Request, Response } from 'express';
import { z } from 'zod';
import { successResponse, errorResponse } from '../utils/response.js';
import * as productService from '../services/productService.js';
import * as stockAlertService from '../services/stockAlertService.js';

const subscribeSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address').max(255),
    customer_name: z.string().trim().max(120).optional(),
});

export async function subscribeBackInStock(req: Request, res: Response) {
    try {
        const product = await productService.getProductByIdOrSlug(req.params.id);
        if (!product || product.status !== 'active') {
            return errorResponse(res, 'Product not found', 404);
        }

        const parsed = subscribeSchema.parse(req.body);
        const result = await stockAlertService.subscribeStockAlert({
            productId: product.id,
            email: parsed.email,
            customerName: parsed.customer_name,
        });

        return successResponse(
            res,
            result,
            `You're on the waitlist! We'll email you as soon as ${product.name} is back in stock.`,
            201
        );
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        console.error('[subscribeBackInStock] Error:', error);
        return errorResponse(res, 'Failed to subscribe for stock alert', 500);
    }
}
