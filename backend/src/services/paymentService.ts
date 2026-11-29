import { pool } from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { savePaymentProof, readPaymentProof, deletePaymentProof } from './storageService.js';
import { getOrderById, isOrderPaymentExpired } from './orderService.js';
import {
    getUpiSettings,
    buildPaymentReference,
    buildUpiPaymentPayload,
    type UpiPaymentPayload,
} from './upiService.js';
import { CHECKOUT_CONFIG } from '../config/config.js';
import {
    sendOrderSubmittedEmail,
    sendPaymentVerifiedEmail,
    sendPaymentRejectedEmail,
    sendOwnerPaymentProofAlert,
    type EmailSendResult,
} from './emailService.js';

export type PaymentStatus =
    | 'PENDING'
    | 'VERIFICATION_PENDING'
    | 'VERIFIED'
    | 'REJECTED'
    // Historical gateway statuses preserved for read compatibility
    | 'CREATED'
    | 'SUCCESS'
    | 'FAILED'
    | 'REFUNDED';

function sanitizePaymentRow(row: RowDataPacket) {
    const isLegacyGateway =
        row.payment_method !== 'UPI_MANUAL' &&
        (Boolean(row.razorpay_order_id) || Boolean(row.razorpay_payment_id));

    return {
        id: row.id,
        order_id: row.order_id,
        customer_id: row.customer_id,
        order_number: row.order_number,
        first_name: row.first_name,
        last_name: row.last_name,
        email: row.email,
        phone: row.phone ?? row.customer_phone ?? null,
        payment_method: row.payment_method || (isLegacyGateway ? 'LEGACY_GATEWAY' : 'UPI_MANUAL'),
        initiation_method: row.initiation_method || null,
        initiation_app: row.initiation_app || null,
        initiated_at: row.initiated_at || null,
        is_legacy_gateway: isLegacyGateway,
        legacy_reference: row.razorpay_payment_id || row.razorpay_order_id || null,
        amount: Number(row.amount),
        currency: row.currency,
        payment_status: row.payment_status,
        order_status: row.order_status ?? null,
        upi_transaction_id: row.upi_transaction_id || null,
        upi_reference: row.upi_reference || null,
        has_proof: Boolean(row.screenshot_path),
        screenshot_mime: row.screenshot_mime || null,
        screenshot_size: row.screenshot_size || null,
        submitted_at: row.submitted_at || null,
        verified_at: row.verified_at || null,
        verified_by_admin_id: row.verified_by_admin_id || null,
        verified_by_name: row.verified_by_name || null,
        rejected_at: row.rejected_at || null,
        rejected_by_admin_id: row.rejected_by_admin_id || null,
        rejected_by_name: row.rejected_by_name || null,
        rejection_reason: row.rejection_reason || null,
        email_notification_status: row.email_notification_status || null,
        paid_at: row.paid_at || null,
        created_at: row.created_at,
        updated_at: row.updated_at,
        shipping_name: row.shipping_name ?? null,
        shipping_phone: row.shipping_phone ?? null,
        shipping_address: row.shipping_address ?? null,
        shipping_city: row.shipping_city ?? null,
        shipping_state: row.shipping_state ?? null,
        shipping_pincode: row.shipping_pincode ?? null,
        shipping_country: row.shipping_country ?? null,
    };
}

export type UpiInitiationMethod = 'UPI_QR' | 'UPI_INTENT';

export async function initiateUpiPayment(params: {
    orderId: number;
    customerId: number;
    initiationMethod: UpiInitiationMethod;
    initiationApp?: string;
}): Promise<{
    paymentId: number;
    orderId: number;
    orderNumber: string;
    paymentStatus: string;
    orderStatus: string;
    initiationMethod: UpiInitiationMethod;
    initiationApp: string | null;
    paymentReference: string;
    upi: UpiPaymentPayload;
}> {
    const conn = await pool.getConnection();
    let paymentId = 0;
    let orderNumber = '';
    let orderTotal = 0;
    let paymentStatus = 'PENDING';
    let upiReference = '';
    const cleanApp = params.initiationApp?.trim().slice(0, 40) || null;

    try {
        await conn.beginTransaction();

        const [orders] = await conn.query<RowDataPacket[]>(
            'SELECT id, order_number, customer_id, status, total, payment_expires_at FROM orders WHERE id = ? FOR UPDATE',
            [params.orderId]
        );
        if (orders.length === 0) throw new Error('ORDER_NOT_FOUND');
        const order = orders[0];
        orderNumber = String(order.order_number);
        orderTotal = Number(order.total);

        if (order.customer_id !== params.customerId) {
            throw new Error('FORBIDDEN_ORDER_ACCESS');
        }
        if (order.status !== 'PENDING') {
            throw new Error('ORDER_NOT_ELIGIBLE');
        }
        if (orderTotal <= 0) {
            throw new Error('INVALID_PAYMENT_AMOUNT');
        }

        const [payments] = await conn.query<RowDataPacket[]>(
            'SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC LIMIT 1 FOR UPDATE',
            [params.orderId]
        );

        const existing = payments.length > 0 ? payments[0] : null;
        if (isOrderPaymentExpired(order, existing)) {
            throw new Error('ORDER_EXPIRED');
        }

        if (!existing) {
            const [ins] = await conn.query<ResultSetHeader>(
                `INSERT INTO payments (order_id, customer_id, payment_method, initiation_method, initiation_app, initiated_at, amount, currency, payment_status)
                 VALUES (?, ?, 'UPI_MANUAL', ?, ?, NOW(), ?, 'INR', 'PENDING')`,
                [params.orderId, params.customerId, params.initiationMethod, cleanApp, orderTotal]
            );
            paymentId = ins.insertId;
            paymentStatus = 'PENDING';
            upiReference = buildPaymentReference(orderNumber, paymentId);
            await conn.query('UPDATE payments SET upi_reference = ? WHERE id = ?', [upiReference, paymentId]);
        } else {
            paymentId = Number(existing.id);
            paymentStatus = String(existing.payment_status);

            if (paymentStatus === 'VERIFIED' || paymentStatus === 'SUCCESS') {
                throw new Error('PAYMENT_ALREADY_VERIFIED');
            }
            if (paymentStatus === 'VERIFICATION_PENDING') {
                throw new Error('DUPLICATE_PAYMENT_SUBMISSION');
            }
            if (paymentStatus !== 'PENDING' && paymentStatus !== 'REJECTED') {
                throw new Error('PAYMENT_NOT_ELIGIBLE');
            }

            upiReference = existing.upi_reference || buildPaymentReference(orderNumber, paymentId);
            await conn.query(
                `UPDATE payments SET
                    upi_reference = ?,
                    initiation_method = ?,
                    initiation_app = ?,
                    initiated_at = NOW()
                 WHERE id = ?`,
                [upiReference, params.initiationMethod, cleanApp, paymentId]
            );
        }

        const auditAction = params.initiationMethod === 'UPI_INTENT' ? 'INITIATED_INTENT' : 'INITIATED_QR';
        await conn.query(
            `INSERT INTO payment_audit_logs (payment_id, order_id, action, previous_status, new_status, actor_type, actor_id, notes)
             VALUES (?, ?, ?, ?, ?, 'CUSTOMER', ?, ?)`,
            [
                paymentId,
                params.orderId,
                auditAction,
                paymentStatus,
                paymentStatus,
                params.customerId,
                `Method: ${params.initiationMethod}${cleanApp ? ` (${cleanApp})` : ''} | Ref: ${upiReference}`,
            ]
        );

        await conn.commit();
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }

    const upi = await buildUpiPaymentPayload({
        amount: orderTotal,
        orderNumber,
        paymentReference: upiReference,
    });

    return {
        paymentId,
        orderId: params.orderId,
        orderNumber,
        paymentStatus,
        orderStatus: 'PENDING',
        initiationMethod: params.initiationMethod,
        initiationApp: cleanApp,
        paymentReference: upiReference,
        upi,
    };
}

export async function submitUpiPaymentProof(params: {
    orderId: number;
    customerId: number;
    upiTransactionId?: string;
    initiationMethod?: UpiInitiationMethod;
    initiationApp?: string;
    fileBuffer: Buffer;
    mime: 'image/jpeg' | 'image/png' | 'image/webp';
    ext: '.jpg' | '.png' | '.webp';
}): Promise<{
    paymentId: number;
    orderNumber: string;
    paymentStatus: 'VERIFICATION_PENDING';
    orderStatus: 'PENDING';
    emailDelivery: EmailSendResult;
}> {
    const conn = await pool.getConnection();
    let newStorageRef: string | null = null;
    let previousStorageRef: string | null = null;
    let committed = false;

    try {
        await conn.beginTransaction();

        const [orders] = await conn.query<RowDataPacket[]>(
            'SELECT id, order_number, customer_id, status, total, payment_expires_at FROM orders WHERE id = ? FOR UPDATE',
            [params.orderId]
        );
        if (orders.length === 0) throw new Error('ORDER_NOT_FOUND');
        const order = orders[0];

        if (order.customer_id !== params.customerId) {
            throw new Error('FORBIDDEN_ORDER_ACCESS');
        }
        if (order.status !== 'PENDING') {
            throw new Error('ORDER_NOT_ELIGIBLE');
        }

        const [payments] = await conn.query<RowDataPacket[]>(
            'SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC LIMIT 1 FOR UPDATE',
            [params.orderId]
        );

        const existingPayment = payments.length > 0 ? payments[0] : null;
        if (isOrderPaymentExpired(order, existingPayment)) {
            throw new Error('ORDER_EXPIRED');
        }

        let paymentId: number;
        let previousStatus: string | null = null;
        let existingUpiReference: string | null = null;
        let existingInitiationMethod: string | null = null;
        let existingInitiationApp: string | null = null;

        if (!existingPayment) {
            const [ins] = await conn.query<ResultSetHeader>(
                `INSERT INTO payments (order_id, customer_id, payment_method, initiation_method, amount, currency, payment_status)
                 VALUES (?, ?, 'UPI_MANUAL', ?, ?, 'INR', 'PENDING')`,
                [params.orderId, params.customerId, params.initiationMethod || 'UPI_QR', order.total]
            );
            paymentId = ins.insertId;
            previousStatus = 'PENDING';
            existingUpiReference = buildPaymentReference(order.order_number, paymentId);
        } else {
            const existing = existingPayment;
            paymentId = existing.id;
            previousStatus = existing.payment_status;
            previousStorageRef = existing.screenshot_path || null;
            existingUpiReference = existing.upi_reference || buildPaymentReference(order.order_number, paymentId);
            existingInitiationMethod = existing.initiation_method || null;
            existingInitiationApp = existing.initiation_app || null;

            if (existing.payment_status === 'VERIFIED' || existing.payment_status === 'SUCCESS') {
                throw new Error('PAYMENT_ALREADY_VERIFIED');
            }
            if (existing.payment_status === 'VERIFICATION_PENDING') {
                throw new Error('DUPLICATE_PAYMENT_SUBMISSION');
            }
            if (existing.payment_status !== 'PENDING' && existing.payment_status !== 'REJECTED') {
                throw new Error('PAYMENT_NOT_ELIGIBLE');
            }
        }

        const cleanTxnId = params.upiTransactionId ? params.upiTransactionId.trim() : null;
        if (cleanTxnId) {
            const [dupUtr] = await conn.query<RowDataPacket[]>(
                `SELECT id FROM payments
                 WHERE upi_transaction_id = ? AND order_id != ? AND payment_status IN ('VERIFICATION_PENDING', 'VERIFIED', 'SUCCESS')
                 LIMIT 1 FOR UPDATE`,
                [cleanTxnId, params.orderId]
            );
            if (dupUtr.length > 0) {
                throw new Error('DUPLICATE_UTR_REFERENCE');
            }
        }

        const stored = await savePaymentProof({
            buffer: params.fileBuffer,
            mime: params.mime,
            ext: params.ext,
            paymentId,
        });
        newStorageRef = stored.storageRef;

        const finalMethod = params.initiationMethod || existingInitiationMethod || 'UPI_QR';
        const finalApp = params.initiationApp?.trim().slice(0, 40) || existingInitiationApp || null;

        await conn.query(
            `UPDATE payments SET
                payment_method = 'UPI_MANUAL',
                initiation_method = ?,
                initiation_app = ?,
                initiated_at = COALESCE(initiated_at, NOW()),
                payment_status = 'VERIFICATION_PENDING',
                upi_transaction_id = ?,
                upi_reference = COALESCE(upi_reference, ?),
                screenshot_path = ?,
                screenshot_mime = ?,
                screenshot_size = ?,
                submitted_at = NOW(),
                rejected_at = NULL,
                rejected_by_admin_id = NULL,
                rejection_reason = NULL
             WHERE id = ?`,
            [
                finalMethod,
                finalApp,
                cleanTxnId || null,
                existingUpiReference,
                stored.storageRef,
                stored.mime,
                stored.size,
                paymentId,
            ]
        );

        const action = previousStatus === 'REJECTED' ? 'RESUBMITTED' : 'SUBMITTED';
        await conn.query(
            `INSERT INTO payment_audit_logs (payment_id, order_id, action, previous_status, new_status, actor_type, actor_id, notes)
             VALUES (?, ?, ?, ?, 'VERIFICATION_PENDING', 'CUSTOMER', ?, ?)`,
            [
                paymentId,
                params.orderId,
                action,
                previousStatus,
                params.customerId,
                cleanTxnId ? `UPI Ref: ${cleanTxnId}` : 'Payment proof screenshot submitted',
            ]
        );

        await conn.commit();
        committed = true;

        // Clean up superseded rejected screenshot only after commit succeeds
        if (previousStorageRef && previousStorageRef !== newStorageRef) {
            await deletePaymentProof(previousStorageRef);
        }

        const fullOrder = await getOrderById(params.orderId);
        const latestPayment = await getPaymentById(paymentId);
        const emailDelivery = fullOrder
            ? await sendOrderSubmittedEmail(fullOrder, latestPayment)
            : { delivered: false, mode: 'smtp' as const, error: 'Order record unavailable' };

        const emailStatusLabel = emailDelivery.delivered
            ? emailDelivery.mode === 'mock'
                ? 'SUBMITTED_MOCK'
                : 'SUBMITTED_SENT'
            : 'SUBMITTED_FAILED';

        await pool.query('UPDATE payments SET email_notification_status = ? WHERE id = ?', [
            emailStatusLabel,
            paymentId,
        ]);

        // Fire non-blocking instant alert to store owner (email and/or webhook)
        if (fullOrder) {
            try {
                const upiSettings = await getUpiSettings();
                const ownerEmail = upiSettings.ownerAlertEmail || CHECKOUT_CONFIG.supportEmail;
                const ownerWebhook = upiSettings.ownerWebhookUrl;
                if (ownerEmail || ownerWebhook) {
                    await sendOwnerPaymentProofAlert(fullOrder, latestPayment, {
                        email: ownerEmail,
                        webhookUrl: ownerWebhook,
                    });
                }
            } catch (alertErr) {
                console.warn('[submitUpiPaymentProof] Owner alert failed non-fatally:', alertErr);
            }
        }

        return {
            paymentId,
            orderNumber: order.order_number,
            paymentStatus: 'VERIFICATION_PENDING',
            orderStatus: 'PENDING',
            emailDelivery,
        };
    } catch (error) {
        if (!committed) {
            await conn.rollback();
            if (newStorageRef) {
                await deletePaymentProof(newStorageRef);
            }
        }
        throw error;
    } finally {
        conn.release();
    }
}

export async function verifyUpiPayment(params: {
    paymentId: number;
    adminId: number;
}): Promise<{
    alreadyVerified: boolean;
    orderNumber: string;
    emailDelivery: EmailSendResult | null;
}> {
    const conn = await pool.getConnection();
    let orderId = 0;
    let orderNumber = '';

    try {
        await conn.beginTransaction();

        const [payments] = await conn.query<RowDataPacket[]>(
            'SELECT * FROM payments WHERE id = ? FOR UPDATE',
            [params.paymentId]
        );
        if (payments.length === 0) throw new Error('PAYMENT_NOT_FOUND');
        const payment = payments[0];
        orderId = payment.order_id;

        const [orders] = await conn.query<RowDataPacket[]>(
            'SELECT id, order_number, status, stock_deducted FROM orders WHERE id = ? FOR UPDATE',
            [orderId]
        );
        if (orders.length === 0) throw new Error('ORDER_NOT_FOUND');
        const order = orders[0];
        orderNumber = order.order_number;

        // Idempotent guard: already verified & stock already deducted
        if (
            (payment.payment_status === 'VERIFIED' || payment.payment_status === 'SUCCESS') &&
            Boolean(order.stock_deducted)
        ) {
            await conn.commit();
            return { alreadyVerified: true, orderNumber, emailDelivery: null };
        }

        if (payment.payment_method !== 'UPI_MANUAL') {
            throw new Error('UNSUPPORTED_PAYMENT_METHOD');
        }
        if (payment.payment_status !== 'VERIFICATION_PENDING') {
            throw new Error(`INVALID_PAYMENT_STATE:${payment.payment_status}`);
        }
        if (order.status !== 'PENDING') {
            throw new Error(`INVALID_ORDER_STATE:${order.status}`);
        }
        if (order.stock_deducted) {
            throw new Error('STOCK_ALREADY_DEDUCTED');
        }

        // Lock all ordered product rows in deterministic order to prevent overselling & deadlocks
        const [items] = await conn.query<RowDataPacket[]>(
            'SELECT product_id, product_name, quantity FROM order_items WHERE order_id = ? ORDER BY product_id ASC',
            [orderId]
        );
        if (items.length === 0) throw new Error('ORDER_HAS_NO_ITEMS');

        const productIds = [...new Set(items.map((i) => Number(i.product_id)))];
        const [lockedProducts] = await conn.query<RowDataPacket[]>(
            'SELECT id, name, stock FROM products WHERE id IN (?) ORDER BY id ASC FOR UPDATE',
            [productIds]
        );
        const productMap = new Map<number, { id: number; name: string; stock: number }>();
        for (const p of lockedProducts) {
            productMap.set(Number(p.id), { id: Number(p.id), name: String(p.name), stock: Number(p.stock) });
        }

        // Check total requested quantity per product first
        const qtyByProduct = new Map<number, number>();
        for (const item of items) {
            const pid = Number(item.product_id);
            qtyByProduct.set(pid, (qtyByProduct.get(pid) || 0) + Number(item.quantity));
        }

        for (const [pid, requiredQty] of qtyByProduct.entries()) {
            const product = productMap.get(pid);
            if (!product) throw new Error(`PRODUCT_NOT_FOUND:${pid}`);
            if (product.stock < requiredQty) {
                throw new Error(`INSUFFICIENT_STOCK:${product.name}`);
            }
        }

        // Deduct stock exactly once
        for (const [pid, requiredQty] of qtyByProduct.entries()) {
            const [stockUpdate] = await conn.query<ResultSetHeader>(
                'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?',
                [requiredQty, pid, requiredQty]
            );
            if (stockUpdate.affectedRows !== 1) {
                const name = productMap.get(pid)?.name || String(pid);
                throw new Error(`INSUFFICIENT_STOCK:${name}`);
            }
        }

        const [orderUpdate] = await conn.query<ResultSetHeader>(
            "UPDATE orders SET status = 'CONFIRMED', stock_deducted = TRUE WHERE id = ? AND status = 'PENDING' AND stock_deducted = FALSE",
            [orderId]
        );
        if (orderUpdate.affectedRows !== 1) {
            throw new Error('ORDER_CONCURRENT_MODIFICATION');
        }

        await conn.query(
            `UPDATE payments SET
                payment_status = 'VERIFIED',
                verified_at = NOW(),
                verified_by_admin_id = ?,
                paid_at = COALESCE(paid_at, NOW()),
                rejection_reason = NULL
             WHERE id = ?`,
            [params.adminId, params.paymentId]
        );

        await conn.query(
            `INSERT INTO payment_audit_logs (payment_id, order_id, action, previous_status, new_status, actor_type, actor_id, notes)
             VALUES (?, ?, 'VERIFIED', ?, 'VERIFIED', 'ADMIN', ?, 'Manual payment verification confirmed')`,
            [params.paymentId, orderId, payment.payment_status, params.adminId]
        );

        await conn.commit();
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }

    const fullOrder = await getOrderById(orderId);
    const updatedPayment = await getPaymentById(params.paymentId);
    const emailDelivery = fullOrder
        ? await sendPaymentVerifiedEmail(fullOrder, updatedPayment)
        : { delivered: false, mode: 'smtp' as const, error: 'Order record unavailable' };

    const emailStatusLabel = emailDelivery.delivered
        ? emailDelivery.mode === 'mock'
            ? 'VERIFIED_MOCK'
            : 'VERIFIED_SENT'
        : 'VERIFIED_FAILED';
    await pool.query('UPDATE payments SET email_notification_status = ? WHERE id = ?', [
        emailStatusLabel,
        params.paymentId,
    ]);

    return { alreadyVerified: false, orderNumber, emailDelivery };
}

export async function rejectUpiPayment(params: {
    paymentId: number;
    adminId: number;
    reason: string;
}): Promise<{
    orderNumber: string;
    emailDelivery: EmailSendResult;
}> {
    const cleanReason = params.reason.trim();
    if (!cleanReason) throw new Error('REJECTION_REASON_REQUIRED');

    const conn = await pool.getConnection();
    let orderId = 0;
    let orderNumber = '';

    try {
        await conn.beginTransaction();

        const [payments] = await conn.query<RowDataPacket[]>(
            'SELECT * FROM payments WHERE id = ? FOR UPDATE',
            [params.paymentId]
        );
        if (payments.length === 0) throw new Error('PAYMENT_NOT_FOUND');
        const payment = payments[0];
        orderId = payment.order_id;

        const [orders] = await conn.query<RowDataPacket[]>(
            'SELECT id, order_number, status FROM orders WHERE id = ? FOR UPDATE',
            [orderId]
        );
        if (orders.length === 0) throw new Error('ORDER_NOT_FOUND');
        const order = orders[0];
        orderNumber = order.order_number;

        if (payment.payment_method !== 'UPI_MANUAL') {
            throw new Error('UNSUPPORTED_PAYMENT_METHOD');
        }
        if (payment.payment_status !== 'VERIFICATION_PENDING') {
            throw new Error(`INVALID_PAYMENT_STATE:${payment.payment_status}`);
        }
        if (order.status !== 'PENDING') {
            throw new Error(`INVALID_ORDER_STATE:${order.status}`);
        }

        await conn.query(
            `UPDATE payments SET
                payment_status = 'REJECTED',
                rejected_at = NOW(),
                rejected_by_admin_id = ?,
                rejection_reason = ?
             WHERE id = ?`,
            [params.adminId, cleanReason, params.paymentId]
        );

        // Give customer a fresh resubmission window after rejection
        await conn.query(
            'UPDATE orders SET payment_expires_at = DATE_ADD(NOW(), INTERVAL ? HOUR) WHERE id = ? AND payment_expires_at IS NOT NULL',
            [CHECKOUT_CONFIG.orderPaymentExpiryHours, orderId]
        );

        await conn.query(
            `INSERT INTO payment_audit_logs (payment_id, order_id, action, previous_status, new_status, actor_type, actor_id, notes)
             VALUES (?, ?, 'REJECTED', ?, 'REJECTED', 'ADMIN', ?, ?)`,
            [params.paymentId, orderId, payment.payment_status, params.adminId, cleanReason]
        );

        await conn.commit();
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }

    const fullOrder = await getOrderById(orderId);
    const emailDelivery = fullOrder
        ? await sendPaymentRejectedEmail(fullOrder, cleanReason)
        : { delivered: false, mode: 'smtp' as const, error: 'Order record unavailable' };

    const emailStatusLabel = emailDelivery.delivered
        ? emailDelivery.mode === 'mock'
            ? 'REJECTED_MOCK'
            : 'REJECTED_SENT'
        : 'REJECTED_FAILED';
    await pool.query('UPDATE payments SET email_notification_status = ? WHERE id = ?', [
        emailStatusLabel,
        params.paymentId,
    ]);

    return { orderNumber, emailDelivery };
}

export async function getPaymentProofFile(paymentId: number): Promise<{ buffer: Buffer; mime: string } | null> {
    const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT screenshot_path FROM payments WHERE id = ? LIMIT 1',
        [paymentId]
    );
    if (rows.length === 0 || !rows[0].screenshot_path) return null;
    return readPaymentProof(rows[0].screenshot_path);
}

export async function listPayments(options: {
    page: number;
    limit: number;
    search?: string;
    status?: string;
}) {
    const page = options.page || 1;
    const limit = options.limit || 20;
    const offset = (page - 1) * limit;

    let conditions = '1=1';
    const params: any[] = [];
    const countParams: any[] = [];

    if (options.search) {
        const like = `%${options.search}%`;
        conditions += ` AND (
            o.order_number LIKE ? OR
            CONCAT(c.first_name, ' ', c.last_name) LIKE ? OR
            c.email LIKE ? OR
            p.upi_transaction_id LIKE ? OR
            p.upi_reference LIKE ? OR
            p.razorpay_payment_id LIKE ?
        )`;
        params.push(like, like, like, like, like, like);
        countParams.push(like, like, like, like, like, like);
    }
    if (options.status) {
        conditions += ' AND p.payment_status = ?';
        params.push(options.status);
        countParams.push(options.status);
    }

    params.push(limit, offset);

    const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT p.*, o.order_number, o.status AS order_status,
                o.shipping_name, o.shipping_phone, o.shipping_address, o.shipping_city, o.shipping_state, o.shipping_pincode, o.shipping_country,
                c.first_name, c.last_name, c.email, c.phone AS customer_phone,
                CONCAT(COALESCE(va.first_name, ''), ' ', COALESCE(va.last_name, '')) AS verified_by_name,
                CONCAT(COALESCE(ra.first_name, ''), ' ', COALESCE(ra.last_name, '')) AS rejected_by_name
         FROM payments p
         JOIN orders o ON o.id = p.order_id
         JOIN customers c ON c.id = p.customer_id
         LEFT JOIN admins va ON va.id = p.verified_by_admin_id
         LEFT JOIN admins ra ON ra.id = p.rejected_by_admin_id
         WHERE ${conditions}
         ORDER BY
            CASE WHEN p.payment_status = 'VERIFICATION_PENDING' THEN 0 ELSE 1 END,
            COALESCE(p.submitted_at, p.created_at) DESC
         LIMIT ? OFFSET ?`,
        params
    );

    const [countResult] = await pool.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS total FROM payments p
         JOIN orders o ON o.id = p.order_id
         JOIN customers c ON c.id = p.customer_id
         WHERE ${conditions}`,
        countParams
    );

    const [statusCountsRows] = await pool.query<RowDataPacket[]>(
        `SELECT payment_status, COUNT(*) AS count FROM payments GROUP BY payment_status`
    );
    const status_counts: Record<string, number> = {};
    for (const row of statusCountsRows) {
        status_counts[String(row.payment_status)] = Number(row.count);
    }

    const total = countResult[0].total as number;
    return {
        items: rows.map(sanitizePaymentRow),
        status_counts,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
}

export async function getPaymentById(id: number) {
    const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT p.*, o.order_number, o.status AS order_status, o.subtotal, o.discount, o.shipping, o.total,
                o.shipping_name, o.shipping_phone, o.shipping_address, o.shipping_city, o.shipping_state, o.shipping_pincode, o.shipping_country,
                c.first_name, c.last_name, c.email, c.phone AS customer_phone,
                CONCAT(COALESCE(va.first_name, ''), ' ', COALESCE(va.last_name, '')) AS verified_by_name,
                CONCAT(COALESCE(ra.first_name, ''), ' ', COALESCE(ra.last_name, '')) AS rejected_by_name
         FROM payments p
         JOIN orders o ON o.id = p.order_id
         JOIN customers c ON c.id = p.customer_id
         LEFT JOIN admins va ON va.id = p.verified_by_admin_id
         LEFT JOIN admins ra ON ra.id = p.rejected_by_admin_id
         WHERE p.id = ?`,
        [id]
    );
    if (rows.length === 0) return null;

    const payment = sanitizePaymentRow(rows[0]);
    const [items] = await pool.query<RowDataPacket[]>(
        'SELECT id, product_id, product_name, product_sku, unit_price, quantity, total_price FROM order_items WHERE order_id = ?',
        [payment.order_id]
    );
    const [auditLogs] = await pool.query<RowDataPacket[]>(
        `SELECT id, action, previous_status, new_status, actor_type, actor_id, notes, created_at
         FROM payment_audit_logs WHERE payment_id = ? ORDER BY created_at DESC, id DESC`,
        [id]
    );

    return {
        ...payment,
        order_subtotal: Number(rows[0].subtotal),
        order_discount: Number(rows[0].discount),
        order_shipping: Number(rows[0].shipping),
        order_total: Number(rows[0].total),
        items,
        audit_logs: auditLogs,
    };
}

export async function getPaymentByOrderId(orderId: number) {
    const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT p.*, o.order_number, o.status AS order_status,
                c.first_name, c.last_name, c.email, c.phone AS customer_phone,
                CONCAT(COALESCE(va.first_name, ''), ' ', COALESCE(va.last_name, '')) AS verified_by_name,
                CONCAT(COALESCE(ra.first_name, ''), ' ', COALESCE(ra.last_name, '')) AS rejected_by_name
         FROM payments p
         JOIN orders o ON o.id = p.order_id
         JOIN customers c ON c.id = p.customer_id
         LEFT JOIN admins va ON va.id = p.verified_by_admin_id
         LEFT JOIN admins ra ON ra.id = p.rejected_by_admin_id
         WHERE p.order_id = ?
         ORDER BY p.created_at DESC
         LIMIT 1`,
        [orderId]
    );
    return rows.length > 0 ? sanitizePaymentRow(rows[0]) : null;
}
