import { Request, Response } from 'express';
import { successResponse, errorResponse } from '../utils/response.js';
import * as orderService from '../services/orderService.js';
import * as paymentService from '../services/paymentService.js';
import * as upiService from '../services/upiService.js';
import { signOrderAccessToken, verifyOrderAccessToken } from '../utils/jwt.js';
import { z } from 'zod';

const createOrderSchema = z.object({
    idempotency_key: z.string().trim().min(8).max(100).optional(),
    customer: z.object({
        first_name: z.string().trim().min(1, 'First name is required').max(100),
        last_name: z.string().trim().min(1, 'Last name is required').max(100),
        email: z.string().trim().email('Valid email address is required').max(255),
        phone: z.string().trim().min(7, 'Valid contact number is required').max(30),
    }),
    address: z.object({
        full_name: z.string().trim().min(1, 'Recipient full name is required').max(255),
        phone: z.string().trim().min(7, 'Delivery contact number is required').max(30),
        address_line: z.string().trim().min(5, 'Complete delivery address is required').max(500),
        city: z.string().trim().min(1, 'City is required').max(100),
        state: z.string().trim().min(1, 'State is required').max(100),
        pincode: z.string().trim().min(4, 'Valid PIN code is required').max(20),
        country: z.string().trim().min(1, 'Country is required').max(100),
    }),
    items: z
        .array(
            z.object({
                product_id: z.number({ coerce: true }).int().positive('Invalid product'),
                quantity: z.number({ coerce: true }).int().min(1, 'Quantity must be at least 1').max(100),
                customizations: z
                    .object({
                        yarn_color: z.string().trim().max(80).optional(),
                        pattern: z.string().trim().max(80).optional(),
                        wrapping_style: z.string().trim().max(80).optional(),
                        gift_note: z.string().trim().max(250).optional(),
                    })
                    .optional(),
            })
        )
        .min(1, 'Order must have at least one item'),
    coupon_code: z.string().trim().max(50).optional(),
});

const trackOrderSchema = z.object({
    order_number: z.string().trim().min(4, 'Order number is required').max(100),
    contact: z.string().trim().min(4, 'Email or phone number is required').max(255),
});

export async function createOrder(req: Request, res: Response) {
    try {
        const data = createOrderSchema.parse(req.body);
        const authenticatedCustomerId = (req as any).user?.id as number | undefined;

        const order = await orderService.createOrder({
            ...data,
            authenticatedCustomerId,
        });

        const upiPayload = await upiService.buildUpiPaymentPayload({
            amount: order.total,
            orderNumber: order.order_number,
            paymentReference: order.upi_reference,
        });

        const orderAccessToken = signOrderAccessToken({
            orderId: order.order_id,
            orderNumber: order.order_number,
            customerId: order.customer_id,
        });

        return successResponse(
            res,
            {
                orderId: order.order_id,
                orderNumber: order.order_number,
                paymentId: order.payment_id,
                paymentStatus: order.payment_status,
                orderStatus: 'PENDING',
                paymentReference: order.upi_reference,
                paymentExpiresAt: order.payment_expires_at,
                subtotal: order.subtotal,
                discount: order.discount,
                shipping: order.shipping,
                total: order.total,
                currency: 'INR',
                orderAccessToken,
                upi: upiPayload,
            },
            order.reusedExisting ? 'Existing pending order retrieved' : 'Order created. Please complete UPI payment and upload screenshot.',
            order.reusedExisting ? 200 : 201
        );
    } catch (error: any) {
        if (error.name === 'ZodError') return errorResponse(res, error.errors[0].message, 400);
        if (error.message === 'INVALID_QUANTITY') return errorResponse(res, 'Invalid quantity', 400);
        if (error.message === 'IDEMPOTENCY_CONFLICT') return errorResponse(res, 'Order access conflict', 403);
        if (error.message === 'CUSTOMER_NOT_FOUND') return errorResponse(res, 'Customer account not found', 404);
        if (error.message?.startsWith('PRODUCT_NOT_FOUND')) return errorResponse(res, 'Product not found', 404);
        if (error.message?.startsWith('PRODUCT_INACTIVE')) {
            return errorResponse(res, `Product "${error.message.split(':')[1]}" is currently unavailable`, 400);
        }
        if (error.message?.startsWith('INSUFFICIENT_STOCK')) {
            return errorResponse(res, `Insufficient stock for "${error.message.split(':')[1]}"`, 400);
        }
        if (error.message?.startsWith('INVALID_COUPON')) {
            return errorResponse(res, error.message.split(':').slice(1).join(':') || 'Invalid coupon', 400);
        }
        console.error('[createOrder] Error:', error);
        return errorResponse(res, 'Failed to create order', 500);
    }
}

export async function getPublicOrder(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) return errorResponse(res, 'Invalid order ID', 400);

        const order = await orderService.getOrderById(id);
        if (!order) return errorResponse(res, 'Order not found', 404);

        const authUser = (req as any).user as { id: number } | undefined;
        const accessTokenHeader = (req.headers['x-order-access-token'] as string | undefined) || (req.query.token as string | undefined);
        const tokenPayload = accessTokenHeader ? verifyOrderAccessToken(accessTokenHeader) : null;

        if (!authUser && !tokenPayload) {
            return errorResponse(res, 'Authentication required to view this order', 401);
        }

        if (authUser && order.customer_id !== authUser.id) {
            return errorResponse(res, 'Forbidden', 403);
        }

        if (!authUser && tokenPayload && (tokenPayload.orderId !== order.id || tokenPayload.customerId !== order.customer_id)) {
            return errorResponse(res, 'Forbidden', 403);
        }

        const payment = await paymentService.getPaymentByOrderId(id);
        const isExpired = orderService.isOrderPaymentExpired(order, payment);
        const canGeneratePayment =
            order.status === 'PENDING' &&
            !isExpired &&
            Number(order.total) > 0 &&
            (!payment || payment.payment_status === 'PENDING' || payment.payment_status === 'REJECTED');

        const upi = canGeneratePayment
            ? await upiService.buildUpiPaymentPayload({
                  amount: Number(order.total),
                  orderNumber: order.order_number,
                  paymentReference: payment?.upi_reference,
              })
            : null;

        return successResponse(res, {
            id: order.id,
            order_number: order.order_number,
            status: order.status,
            expired: isExpired,
            payment_expires_at: order.payment_expires_at || null,
            subtotal: Number(order.subtotal),
            discount: Number(order.discount),
            shipping: Number(order.shipping),
            total: Number(order.total),
            shipping_name: order.shipping_name,
            shipping_phone: order.shipping_phone,
            shipping_address: order.shipping_address,
            shipping_city: order.shipping_city,
            shipping_state: order.shipping_state,
            shipping_pincode: order.shipping_pincode,
            shipping_country: order.shipping_country,
            placed_at: order.placed_at,
            items: order.items,
            payment: payment
                ? {
                      id: payment.id,
                      payment_method: payment.payment_method,
                      initiation_method: payment.initiation_method,
                      initiation_app: payment.initiation_app,
                      payment_status: payment.payment_status,
                      upi_transaction_id: payment.upi_transaction_id,
                      upi_reference: payment.upi_reference,
                      rejection_reason: payment.rejection_reason,
                      submitted_at: payment.submitted_at,
                      verified_at: payment.verified_at,
                      rejected_at: payment.rejected_at,
                      has_proof: payment.has_proof,
                  }
                : null,
            upi,
        });
    } catch (error) {
        console.error('[getPublicOrder] Error:', error);
        return errorResponse(res, 'Failed to fetch order', 500);
    }
}

export async function trackOrder(req: Request, res: Response) {
    try {
        const parsed = trackOrderSchema.parse(req.body);
        const order = await orderService.trackPublicOrder(parsed.order_number, parsed.contact);
        if (!order) {
            return errorResponse(
                res,
                'No matching order found for that Order Number and Email / Phone combination.',
                404
            );
        }

        const payment = await paymentService.getPaymentByOrderId(order.id);
        const isExpired = orderService.isOrderPaymentExpired(order, payment);
        const canResubmit =
            order.status === 'PENDING' &&
            !isExpired &&
            Number(order.total) > 0 &&
            (!payment || payment.payment_status === 'PENDING' || payment.payment_status === 'REJECTED');

        const orderAccessToken = canResubmit
            ? signOrderAccessToken({
                  orderId: order.id,
                  orderNumber: order.order_number,
                  customerId: order.customer_id,
              })
            : undefined;

        const upi = canResubmit
            ? await upiService.buildUpiPaymentPayload({
                  amount: Number(order.total),
                  orderNumber: order.order_number,
                  paymentReference: payment?.upi_reference,
              })
            : null;

        return successResponse(res, {
            id: order.id,
            order_number: order.order_number,
            status: order.status,
            expired: isExpired,
            subtotal: Number(order.subtotal),
            discount: Number(order.discount),
            shipping: Number(order.shipping),
            total: Number(order.total),
            shipping_name: order.shipping_name,
            shipping_city: order.shipping_city,
            shipping_state: order.shipping_state,
            shipping_pincode: order.shipping_pincode,
            shipping_country: order.shipping_country,
            placed_at: order.placed_at,
            updated_at: order.updated_at,
            items: order.items.map((item: any) => ({
                id: item.id,
                product_id: item.product_id,
                product_name: item.product_name,
                unit_price: Number(item.unit_price),
                quantity: item.quantity,
                total_price: Number(item.total_price),
                customizations: item.customizations || null,
            })),
            payment: payment
                ? {
                      payment_method: payment.payment_method,
                      initiation_method: payment.initiation_method,
                      payment_status: payment.payment_status,
                      upi_transaction_id: payment.upi_transaction_id,
                      upi_reference: payment.upi_reference,
                      rejection_reason: payment.rejection_reason,
                      submitted_at: payment.submitted_at,
                      verified_at: payment.verified_at,
                      rejected_at: payment.rejected_at,
                  }
                : null,
            canResubmit,
            orderAccessToken,
            upi,
        });
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return errorResponse(res, error.errors[0].message, 400);
        }
        console.error('[trackOrder] Error:', error);
        return errorResponse(res, 'Failed to track order', 500);
    }
}

export async function listOrders(req: Request, res: Response) {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;
        const search = req.query.search as string;
        const status = req.query.status as string;
        const result = await orderService.getOrders({ page, limit, search, status });
        return successResponse(res, result);
    } catch {
        return errorResponse(res, 'Failed to fetch orders', 500);
    }
}

export async function getOrder(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        if (isNaN(id)) return errorResponse(res, 'Invalid order ID', 400);
        const order = await orderService.getOrderById(id);
        if (!order) return errorResponse(res, 'Order not found', 404);

        const payment = await paymentService.getPaymentByOrderId(id);
        return successResponse(res, { ...order, payment: payment || null });
    } catch {
        return errorResponse(res, 'Failed to fetch order', 500);
    }
}

export async function updateOrderStatus(req: Request, res: Response) {
    try {
        const id = parseInt(req.params.id, 10);
        const { status } = req.body;
        if (!status) return errorResponse(res, 'Status is required', 400);
        await orderService.updateOrderStatus(id, status);
        return successResponse(res, null, 'Order status updated');
    } catch (error: any) {
        if (error.message === 'ORDER_NOT_FOUND') return errorResponse(res, 'Order not found', 404);
        if (error.message === 'INVALID_STATUS') return errorResponse(res, 'Invalid status', 400);
        if (error.message === 'REQUIRE_PAYMENT_VERIFICATION') {
            return errorResponse(res, 'Pending orders can only be confirmed by verifying payment in the Payments panel', 400);
        }
        if (error.message?.startsWith('INVALID_TRANSITION')) {
            return errorResponse(res, `Invalid status transition: ${error.message.split(':')[1]}`, 400);
        }
        return errorResponse(res, 'Failed to update order status', 500);
    }
}
