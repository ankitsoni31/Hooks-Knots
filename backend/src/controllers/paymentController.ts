import { Request, Response } from 'express';
import { z } from 'zod';
import { successResponse, errorResponse } from '../utils/response.js';
import * as paymentService from '../services/paymentService.js';
import * as orderService from '../services/orderService.js';
import * as upiService from '../services/upiService.js';
import { detectValidatedImageFormat } from '../middleware/upload.middleware.js';
import { verifyOrderAccessToken } from '../utils/jwt.js';

const initiatePaymentSchema = z.object({
    order_id: z.coerce.number().int().positive('Valid order ID is required'),
    initiation_method: z.enum(['UPI_QR', 'UPI_INTENT']).default('UPI_QR'),
    initiation_app: z.string().trim().max(40).optional(),
    order_access_token: z.string().optional(),
});

const submitProofSchema = z.object({
    order_id: z.coerce.number().int().positive('Valid order ID is required'),
    upi_transaction_id: z
        .string()
        .trim()
        .max(120, 'UPI reference ID is too long')
        .optional()
        .refine((val) => !val || /^[a-zA-Z0-9._\-/]{4,120}$/.test(val), {
            message: 'UPI transaction/reference ID must be 4-120 valid characters (letters, numbers, -, _, ., /)',
        }),
    initiation_method: z.enum(['UPI_QR', 'UPI_INTENT']).optional(),
    initiation_app: z.string().trim().max(40).optional(),
    order_access_token: z.string().optional(),
});

const rejectPaymentSchema = z.object({
    rejection_reason: z.string().trim().min(3, 'Rejection reason must be at least 3 characters').max(1000),
});

function verifyOrderOwnership(
    req: Request,
    order: { id: number; customer_id: number },
    bodyToken?: string
): { authorized: true } | { authorized: false; status: 401 | 403; message: string } {
    const authUser = (req as any).user as { id: number } | undefined;
    const tokenStr = (req.headers['x-order-access-token'] as string | undefined) || bodyToken;
    const tokenPayload = tokenStr ? verifyOrderAccessToken(tokenStr) : null;

    if (!authUser && !tokenPayload) {
        return { authorized: false, status: 401, message: 'Authentication required to access this order payment' };
    }
    if (authUser && order.customer_id !== authUser.id) {
        return { authorized: false, status: 403, message: 'You are not authorized to access payment for this order' };
    }
    if (!authUser && (!tokenPayload || tokenPayload.orderId !== order.id || tokenPayload.customerId !== order.customer_id)) {
        return { authorized: false, status: 403, message: 'Invalid or unauthorized order payment token' };
    }
    return { authorized: true };
}

// GET /api/payments/upi/config (public non-secret UPI payment display info)
export async function getUpiConfig(_req: Request, res: Response) {
    try {
        const settings = await upiService.getUpiSettings();
        return successResponse(res, {
            configured: upiService.isValidUpiId(settings.upiId),
            upiId: settings.upiId,
            businessName: settings.businessName,
            merchantCode: settings.merchantCode && upiService.isValidMerchantCode(settings.merchantCode)
                ? settings.merchantCode
                : null,
        });
    } catch {
        return errorResponse(res, 'Failed to fetch UPI configuration', 500);
    }
}

// POST /api/payments/upi/initiate (authoritative UPI QR / UPI Intent initiation)
export async function initiateUpiPayment(req: Request, res: Response) {
    try {
        const parsed = initiatePaymentSchema.parse(req.body);
        const order = await orderService.getOrderById(parsed.order_id);
        if (!order) {
            return errorResponse(res, 'Order not found', 404);
        }

        const authCheck = verifyOrderOwnership(req, order, parsed.order_access_token);
        if (!authCheck.authorized) {
            return errorResponse(res, authCheck.message, authCheck.status);
        }

        const result = await paymentService.initiateUpiPayment({
            orderId: order.id,
            customerId: order.customer_id,
            initiationMethod: parsed.initiation_method,
            initiationApp: parsed.initiation_app,
        });

        return successResponse(
            res,
            result,
            'UPI payment request initiated. Payment remains pending until proof is submitted and verified.'
        );
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        if (error.message === 'ORDER_NOT_FOUND') {
            return errorResponse(res, 'Order not found', 404);
        }
        if (error.message === 'FORBIDDEN_ORDER_ACCESS') {
            return errorResponse(res, 'You are not authorized to initiate payment for this order', 403);
        }
        if (error.message === 'ORDER_EXPIRED') {
            return errorResponse(res, 'This order payment window has expired. Please place a new order.', 410);
        }
        if (error.message === 'PAYMENT_ALREADY_VERIFIED') {
            return errorResponse(res, 'This order payment has already been verified.', 409);
        }
        if (error.message === 'DUPLICATE_PAYMENT_SUBMISSION') {
            return errorResponse(res, 'Payment proof has already been submitted and is awaiting verification.', 409);
        }
        if (
            error.message === 'ORDER_NOT_ELIGIBLE' ||
            error.message === 'PAYMENT_NOT_ELIGIBLE' ||
            error.message === 'INVALID_PAYMENT_AMOUNT'
        ) {
            return errorResponse(res, 'This order is not eligible for payment initiation.', 400);
        }
        console.error('[initiateUpiPayment] Error:', error);
        return errorResponse(res, 'Failed to initiate UPI payment', 500);
    }
}

// POST /api/payments/upi/submit (customer submits payment proof screenshot)
export async function submitUpiProof(req: Request, res: Response) {
    try {
        const parsed = submitProofSchema.parse(req.body);
        const file = req.file;
        if (!file || !file.buffer) {
            return errorResponse(res, 'Payment screenshot is required', 400);
        }

        const validatedImage = detectValidatedImageFormat(file.buffer, file.mimetype);
        if (!validatedImage) {
            return errorResponse(
                res,
                'Invalid screenshot file. Only genuine JPEG, JPG, PNG, or WEBP images are accepted.',
                400
            );
        }

        const order = await orderService.getOrderById(parsed.order_id);
        if (!order) {
            return errorResponse(res, 'Order not found', 404);
        }

        // Enforce strict ownership: prevent IDOR and unauthorized submission on another customer's order
        const authCheck = verifyOrderOwnership(req, order, parsed.order_access_token);
        if (!authCheck.authorized) {
            return errorResponse(res, authCheck.message, authCheck.status);
        }

        const result = await paymentService.submitUpiPaymentProof({
            orderId: order.id,
            customerId: order.customer_id,
            upiTransactionId: parsed.upi_transaction_id,
            initiationMethod: parsed.initiation_method,
            initiationApp: parsed.initiation_app,
            fileBuffer: file.buffer,
            mime: validatedImage.mime,
            ext: validatedImage.ext,
        });

        return successResponse(
            res,
            {
                paymentId: result.paymentId,
                orderNumber: result.orderNumber,
                paymentStatus: result.paymentStatus,
                orderStatus: result.orderStatus,
                emailNotification: result.emailDelivery,
            },
            'Payment proof submitted. Your order is awaiting manual verification.'
        );
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        if (error.message === 'ORDER_NOT_FOUND') {
            return errorResponse(res, 'Order not found', 404);
        }
        if (error.message === 'FORBIDDEN_ORDER_ACCESS') {
            return errorResponse(res, 'You are not authorized to submit payment proof for this order', 403);
        }
        if (error.message === 'ORDER_EXPIRED') {
            return errorResponse(res, 'This order payment window has expired. Please place a new order.', 410);
        }
        if (error.message === 'DUPLICATE_PAYMENT_SUBMISSION') {
            return errorResponse(res, 'Payment proof has already been submitted and is awaiting verification.', 409);
        }
        if (error.message === 'DUPLICATE_UTR_REFERENCE') {
            return errorResponse(res, 'This UPI transaction reference ID has already been submitted for another order.', 409);
        }
        if (error.message === 'PAYMENT_ALREADY_VERIFIED') {
            return errorResponse(res, 'This order payment has already been verified.', 409);
        }
        if (error.message === 'ORDER_NOT_ELIGIBLE' || error.message === 'PAYMENT_NOT_ELIGIBLE') {
            return errorResponse(res, 'This order is no longer eligible for payment proof submission.', 400);
        }
        console.error('[submitUpiProof] Error:', error);
        return errorResponse(res, 'Failed to submit payment proof', 500);
    }
}

// GET /api/admin/payments
export async function listPayments(req: Request, res: Response) {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;
        const search = req.query.search as string;
        const status = req.query.status as string;
        const result = await paymentService.listPayments({ page, limit, search, status });
        return successResponse(res, result);
    } catch (error) {
        console.error('[listPayments] Error:', error);
        return errorResponse(res, 'Failed to fetch payments', 500);
    }
}

// GET /api/admin/payments/:id
export async function getPayment(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) return errorResponse(res, 'Invalid payment ID', 400);
        const payment = await paymentService.getPaymentById(id);
        if (!payment) return errorResponse(res, 'Payment not found', 404);
        return successResponse(res, payment);
    } catch {
        return errorResponse(res, 'Failed to fetch payment', 500);
    }
}

// GET /api/admin/payments/:id/proof (admin-only secure screenshot access)
export async function getPaymentProof(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) return errorResponse(res, 'Invalid payment ID', 400);

        const proof = await paymentService.getPaymentProofFile(id);
        if (!proof) return errorResponse(res, 'Payment proof screenshot not found', 404);

        res.setHeader('Content-Type', proof.mime);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store, max-age=0');
        res.setHeader('Content-Disposition', 'inline');
        return res.send(proof.buffer);
    } catch (error) {
        console.error('[getPaymentProof] Error:', error);
        return errorResponse(res, 'Failed to retrieve payment proof', 500);
    }
}

// POST /api/admin/payments/:id/verify
export async function verifyManualPayment(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) return errorResponse(res, 'Invalid payment ID', 400);
        const adminId = (req as any).admin.id as number;

        const result = await paymentService.verifyUpiPayment({ paymentId: id, adminId });

        return successResponse(
            res,
            result,
            result.alreadyVerified
                ? 'Payment was already verified'
                : `Payment verified and order ${result.orderNumber} confirmed`
        );
    } catch (error: any) {
        if (error.message === 'PAYMENT_NOT_FOUND') return errorResponse(res, 'Payment not found', 404);
        if (error.message === 'ORDER_NOT_FOUND') return errorResponse(res, 'Order not found', 404);
        if (error.message === 'UNSUPPORTED_PAYMENT_METHOD') {
            return errorResponse(res, 'Only manual UPI payments can be verified here', 400);
        }
        if (error.message?.startsWith('INSUFFICIENT_STOCK')) {
            return errorResponse(
                res,
                `Insufficient stock for "${error.message.split(':')[1]}". Restock or reject this payment.`,
                409
            );
        }
        if (error.message?.startsWith('INVALID_PAYMENT_STATE') || error.message?.startsWith('INVALID_ORDER_STATE')) {
            return errorResponse(res, 'Payment or order is not in a verifiable state', 400);
        }
        if (error.message === 'STOCK_ALREADY_DEDUCTED') {
            return errorResponse(res, 'Stock has already been deducted for this order', 409);
        }
        console.error('[verifyManualPayment] Error:', error);
        return errorResponse(res, 'Failed to verify payment', 500);
    }
}

// POST /api/admin/payments/:id/reject
export async function rejectManualPayment(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) return errorResponse(res, 'Invalid payment ID', 400);
        const adminId = (req as any).admin.id as number;

        const bodyReason = req.body.rejection_reason ?? req.body.reason;
        const parsed = rejectPaymentSchema.parse({ rejection_reason: bodyReason });

        const result = await paymentService.rejectUpiPayment({
            paymentId: id,
            adminId,
            reason: parsed.rejection_reason,
        });

        return successResponse(
            res,
            result,
            `Payment rejected for order ${result.orderNumber}`
        );
    } catch (error: any) {
        if (error.name === 'ZodError') return errorResponse(res, error.errors[0].message, 400);
        if (error.message === 'PAYMENT_NOT_FOUND') return errorResponse(res, 'Payment not found', 404);
        if (error.message === 'ORDER_NOT_FOUND') return errorResponse(res, 'Order not found', 404);
        if (error.message === 'UNSUPPORTED_PAYMENT_METHOD') {
            return errorResponse(res, 'Only manual UPI payments can be rejected here', 400);
        }
        if (error.message?.startsWith('INVALID_PAYMENT_STATE') || error.message?.startsWith('INVALID_ORDER_STATE')) {
            return errorResponse(res, 'Only payments awaiting verification on pending orders can be rejected', 400);
        }
        console.error('[rejectManualPayment] Error:', error);
        return errorResponse(res, 'Failed to reject payment', 500);
    }
}
