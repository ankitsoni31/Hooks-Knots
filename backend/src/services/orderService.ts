import { pool } from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { findOrCreateCustomer, createAddress } from './customerService.js';
import { CHECKOUT_CONFIG } from '../config/config.js';
import { buildPaymentReference } from './upiService.js';

const VALID_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

// Allowed status transitions (PENDING -> CONFIRMED must go through manual payment verification)
const STATUS_TRANSITIONS: Record<string, string[]> = {
    PENDING: ['CANCELLED'],
    CONFIRMED: ['PROCESSING', 'CANCELLED'],
    PROCESSING: ['SHIPPED'],
    SHIPPED: ['DELIVERED'],
    DELIVERED: [],
    CANCELLED: [],
};

function generateOrderNumber(): string {
    const date = new Date();
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `HK-${y}${m}${d}-${rand}`;
}

export interface CreateOrderResult {
    order_id: number;
    order_number: string;
    customer_id: number;
    subtotal: number;
    discount: number;
    shipping: number;
    total: number;
    payment_id: number;
    payment_status: string;
    upi_reference: string;
    payment_expires_at: string | null;
    reusedExisting?: boolean;
}

export function isOrderPaymentExpired(
    order: { status?: string; payment_expires_at?: string | Date | null; [key: string]: any },
    payment?: { payment_status?: string | null; [key: string]: any } | null
): boolean {
    if (order.status === 'EXPIRED') return true;
    if (order.status !== 'PENDING') return false;
    // Only unsubmitted PENDING payments expire automatically
    if (payment && payment.payment_status && payment.payment_status !== 'PENDING') {
        return false;
    }
    if (!order.payment_expires_at) return false;
    const expiresAtMs = new Date(order.payment_expires_at).getTime();
    return Number.isFinite(expiresAtMs) && expiresAtMs <= Date.now();
}

export interface ItemCustomizations {
    yarn_color?: string;
    pattern?: string;
    wrapping_style?: string;
    gift_note?: string;
}

function serializeCustomizations(c?: ItemCustomizations | null): string | null {
    if (!c) return null;
    const clean: ItemCustomizations = {};
    if (c.yarn_color?.trim()) clean.yarn_color = c.yarn_color.trim().slice(0, 80);
    if (c.pattern?.trim()) clean.pattern = c.pattern.trim().slice(0, 80);
    if (c.wrapping_style?.trim()) clean.wrapping_style = c.wrapping_style.trim().slice(0, 80);
    if (c.gift_note?.trim()) clean.gift_note = c.gift_note.trim().slice(0, 250);
    return Object.keys(clean).length > 0 ? JSON.stringify(clean) : null;
}

function parseCustomizations(raw: unknown): ItemCustomizations | null {
    if (!raw) return null;
    if (typeof raw === 'object') return raw as ItemCustomizations;
    if (typeof raw === 'string') {
        try {
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : null;
        } catch {
            return null;
        }
    }
    return null;
}

export async function createOrder(data: {
    authenticatedCustomerId?: number;
    idempotency_key?: string;
    customer: { first_name: string; last_name: string; email: string; phone?: string };
    address: { full_name: string; phone?: string; address_line: string; city: string; state: string; pincode: string; country: string };
    items: { product_id: number; quantity: number; customizations?: ItemCustomizations }[];
    coupon_code?: string;
}): Promise<CreateOrderResult> {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        // 0. Idempotency check: prevent duplicate order creation from accidental double clicks/retries
        if (data.idempotency_key) {
            const [existingOrders] = await connection.query<RowDataPacket[]>(
                `SELECT o.id, o.order_number, o.customer_id, o.subtotal, o.discount, o.shipping, o.total, o.status, o.payment_expires_at,
                        p.id AS payment_id, p.payment_status, p.upi_reference
                 FROM orders o
                 LEFT JOIN payments p ON p.order_id = o.id
                 WHERE o.idempotency_key = ?
                 ORDER BY p.created_at DESC
                 LIMIT 1 FOR UPDATE`,
                [data.idempotency_key]
            );
            if (existingOrders.length > 0) {
                const existing = existingOrders[0];
                if (
                    data.authenticatedCustomerId &&
                    existing.customer_id !== data.authenticatedCustomerId
                ) {
                    throw new Error('IDEMPOTENCY_CONFLICT');
                }
                const upiReference = existing.upi_reference || buildPaymentReference(existing.order_number, existing.payment_id);
                if (existing.payment_id && !existing.upi_reference) {
                    await connection.query('UPDATE payments SET upi_reference = ? WHERE id = ?', [upiReference, existing.payment_id]);
                }
                await connection.commit();
                return {
                    order_id: existing.id,
                    order_number: existing.order_number,
                    customer_id: existing.customer_id,
                    subtotal: Number(existing.subtotal),
                    discount: Number(existing.discount),
                    shipping: Number(existing.shipping),
                    total: Number(existing.total),
                    payment_id: existing.payment_id,
                    payment_status: existing.payment_status || 'PENDING',
                    upi_reference: upiReference,
                    payment_expires_at: existing.payment_expires_at ? new Date(existing.payment_expires_at).toISOString() : null,
                    reusedExisting: true,
                };
            }
        }

        // 1. Resolve customer securely (bind to authenticated customer when logged in)
        let customerId: number;
        if (data.authenticatedCustomerId) {
            const [custRows] = await connection.query<RowDataPacket[]>(
                'SELECT id FROM customers WHERE id = ? LIMIT 1',
                [data.authenticatedCustomerId]
            );
            if (custRows.length === 0) throw new Error('CUSTOMER_NOT_FOUND');
            customerId = custRows[0].id;
            await connection.query(
                'UPDATE customers SET first_name = ?, last_name = ?, phone = COALESCE(?, phone) WHERE id = ?',
                [data.customer.first_name, data.customer.last_name, data.customer.phone || null, customerId]
            );
        } else {
            customerId = await findOrCreateCustomer(data.customer, connection);
        }

        // 2. Create address record
        const addressId = await createAddress(customerId, data.address, connection);

        // 3. Validate products and compute totals strictly from DB prices (no stock deduction yet)
        const orderItems: {
            product_id: number;
            product_name: string;
            product_sku: string | null;
            unit_price: number;
            quantity: number;
            total_price: number;
            customizations: string | null;
        }[] = [];
        let subtotal = 0;

        for (const item of data.items) {
            if (!item.quantity || item.quantity < 1) throw new Error('INVALID_QUANTITY');

            const [products] = await connection.query<RowDataPacket[]>(
                'SELECT id, name, sku, price, discount_price, stock, status FROM products WHERE id = ?',
                [item.product_id]
            );
            if (products.length === 0) throw new Error(`PRODUCT_NOT_FOUND:${item.product_id}`);
            const product = products[0];

            if (product.status !== 'active') throw new Error(`PRODUCT_INACTIVE:${product.name}`);
            if (product.stock < item.quantity) throw new Error(`INSUFFICIENT_STOCK:${product.name}`);

            const unitPrice = Number(product.discount_price) > 0 ? Number(product.discount_price) : Number(product.price);
            const itemTotal = Math.round(unitPrice * item.quantity * 100) / 100;
            subtotal = Math.round((subtotal + itemTotal) * 100) / 100;

            orderItems.push({
                product_id: product.id,
                product_name: product.name,
                product_sku: product.sku,
                unit_price: unitPrice,
                quantity: item.quantity,
                total_price: itemTotal,
                customizations: serializeCustomizations(item.customizations),
            });
        }

        // 4. Validate coupon atomically with row lock
        let discount = 0;
        let couponId: number | null = null;

        if (data.coupon_code && data.coupon_code.trim()) {
            const normalizedCode = data.coupon_code.trim().toUpperCase();
            const [couponRows] = await connection.query<RowDataPacket[]>(
                'SELECT * FROM coupons WHERE code = ? FOR UPDATE',
                [normalizedCode]
            );
            if (couponRows.length === 0) throw new Error('INVALID_COUPON:Invalid coupon code');
            const coupon = couponRows[0];

            if (!coupon.is_active) throw new Error('INVALID_COUPON:Coupon is inactive');
            if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
                throw new Error('INVALID_COUPON:Coupon has expired');
            }
            if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
                throw new Error('INVALID_COUPON:Coupon usage limit reached');
            }
            if (coupon.min_order_amount && subtotal < Number(coupon.min_order_amount)) {
                throw new Error(`INVALID_COUPON:Minimum order amount of ₹${coupon.min_order_amount} required`);
            }

            const value = Number(coupon.discount_value);
            if (coupon.discount_type === 'PERCENTAGE') {
                discount = subtotal * (value / 100);
                if (coupon.max_discount_amount && discount > Number(coupon.max_discount_amount)) {
                    discount = Number(coupon.max_discount_amount);
                }
            } else {
                discount = value;
            }
            if (discount > subtotal) discount = subtotal;
            discount = Math.round(discount * 100) / 100;
            couponId = coupon.id;
        }

        const shipping = Math.round(CHECKOUT_CONFIG.shippingCharge * 100) / 100;
        const total = Math.max(0, Math.round((subtotal - discount + shipping) * 100) / 100);

        // 5. Generate unique order number
        let orderNumber = generateOrderNumber();
        let attempts = 0;
        while (attempts < 5) {
            const [existing] = await connection.query<RowDataPacket[]>(
                'SELECT id FROM orders WHERE order_number = ?',
                [orderNumber]
            );
            if (existing.length === 0) break;
            orderNumber = generateOrderNumber();
            attempts++;
        }

        // 6. Create PENDING order (stock_deducted = FALSE) with payment expiry window
        const expiryHours = CHECKOUT_CONFIG.orderPaymentExpiryHours;
        const paymentExpiresAt = new Date(Date.now() + expiryHours * 60 * 60 * 1000);
        const [orderResult] = await connection.query<ResultSetHeader>(
            `INSERT INTO orders (
                customer_id, address_id, coupon_id, order_number, idempotency_key,
                status, stock_deducted, subtotal, discount, shipping, total,
                shipping_name, shipping_phone, shipping_address, shipping_city,
                shipping_state, shipping_pincode, shipping_country, payment_expires_at
            ) VALUES (?,?,?,?,?,'PENDING',FALSE,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
                customerId,
                addressId,
                couponId,
                orderNumber,
                data.idempotency_key || null,
                subtotal,
                discount,
                shipping,
                total,
                data.address.full_name,
                data.address.phone || null,
                data.address.address_line,
                data.address.city,
                data.address.state,
                data.address.pincode,
                data.address.country,
                paymentExpiresAt,
            ]
        );
        const orderId = orderResult.insertId;

        if (couponId) {
            await connection.query('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?', [couponId]);
        }

        // 7. Create order items
        for (const item of orderItems) {
            await connection.query<ResultSetHeader>(
                `INSERT INTO order_items (order_id, product_id, product_name, product_sku, unit_price, quantity, total_price, customizations)
                 VALUES (?,?,?,?,?,?,?,?)`,
                [orderId, item.product_id, item.product_name, item.product_sku, item.unit_price, item.quantity, item.total_price, item.customizations]
            );
        }

        // 8. Create initial manual UPI payment record in PENDING state with unique payment reference
        const [paymentResult] = await connection.query<ResultSetHeader>(
            `INSERT INTO payments (order_id, customer_id, payment_method, initiation_method, initiated_at, amount, currency, payment_status)
             VALUES (?, ?, 'UPI_MANUAL', 'UPI_QR', NOW(), ?, 'INR', 'PENDING')`,
            [orderId, customerId, total]
        );
        const paymentId = paymentResult.insertId;
        const upiReference = buildPaymentReference(orderNumber, paymentId);
        await connection.query('UPDATE payments SET upi_reference = ? WHERE id = ?', [upiReference, paymentId]);

        await connection.commit();
        return {
            order_id: orderId,
            order_number: orderNumber,
            customer_id: customerId,
            subtotal,
            discount,
            shipping,
            total,
            payment_id: paymentId,
            payment_status: 'PENDING',
            upi_reference: upiReference,
            payment_expires_at: paymentExpiresAt.toISOString(),
        };
    } catch (e) {
        await connection.rollback();
        throw e;
    } finally {
        connection.release();
    }
}

export async function getOrders(options: {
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
        conditions += ` AND (o.order_number LIKE ? OR CONCAT(c.first_name,' ',c.last_name) LIKE ? OR c.email LIKE ? OR c.phone LIKE ?)`;
        params.push(like, like, like, like);
        countParams.push(like, like, like, like);
    }
    if (options.status) {
        conditions += ' AND o.status = ?';
        params.push(options.status);
        countParams.push(options.status);
    }

    const query = `
        SELECT o.id, o.order_number, o.status, o.stock_deducted, o.subtotal, o.discount, o.shipping, o.total, o.placed_at,
               c.first_name, c.last_name, c.email, c.phone,
               (SELECT p.payment_status FROM payments p WHERE p.order_id = o.id ORDER BY p.created_at DESC LIMIT 1) AS payment_status
        FROM orders o
        JOIN customers c ON c.id = o.customer_id
        WHERE ${conditions}
        ORDER BY o.placed_at DESC
        LIMIT ? OFFSET ?
    `;
    const countQuery = `SELECT COUNT(o.id) AS total FROM orders o JOIN customers c ON c.id = o.customer_id WHERE ${conditions}`;

    params.push(limit, offset);
    const [rows] = await pool.query<RowDataPacket[]>(query, params);
    const [countResult] = await pool.query<RowDataPacket[]>(countQuery, countParams);
    const total = countResult[0].total as number;

    return {
        items: rows,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
}

export interface OrderRecord {
    id: number;
    customer_id: number;
    address_id: number;
    coupon_id: number | null;
    order_number: string;
    idempotency_key: string | null;
    status: string;
    stock_deducted: boolean | number;
    subtotal: number | string;
    discount: number | string;
    shipping: number | string;
    total: number | string;
    shipping_name: string | null;
    shipping_phone: string | null;
    shipping_address: string | null;
    shipping_city: string | null;
    shipping_state: string | null;
    shipping_pincode: string | null;
    shipping_country: string | null;
    placed_at: string;
    payment_expires_at?: string | null;
    updated_at: string;
    first_name: string;
    last_name: string;
    email: string;
    customer_phone: string | null;
    items: RowDataPacket[];
}

export async function getOrderById(id: number): Promise<OrderRecord | null> {
    const [orders] = await pool.query<RowDataPacket[]>(
        `SELECT o.*, c.first_name, c.last_name, c.email, c.phone AS customer_phone
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE o.id = ?`,
        [id]
    );
    if (orders.length === 0) return null;
    const order = orders[0] as unknown as Omit<OrderRecord, 'items'>;

    const [items] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM order_items WHERE order_id = ?',
        [id]
    );

    const formattedItems = items.map((item) => ({
        ...item,
        customizations: parseCustomizations(item.customizations),
    }));

    return { ...order, items: formattedItems };
}

export async function trackPublicOrder(orderNumber: string, contact: string): Promise<OrderRecord | null> {
    const cleanOrderNum = orderNumber.trim();
    const cleanContact = contact.trim().toLowerCase();
    const digitsOnly = contact.replace(/\D/g, '');

    const [orders] = await pool.query<RowDataPacket[]>(
        `SELECT o.*, c.first_name, c.last_name, c.email, c.phone AS customer_phone
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE LOWER(o.order_number) = LOWER(?)
         LIMIT 1`,
        [cleanOrderNum]
    );
    if (orders.length === 0) return null;

    const order = orders[0];
    const emailMatches = String(order.email || '').trim().toLowerCase() === cleanContact;
    const customerDigits = String(order.customer_phone || '').replace(/\D/g, '');
    const shippingDigits = String(order.shipping_phone || '').replace(/\D/g, '');
    const phoneMatches =
        digitsOnly.length >= 7 &&
        ((customerDigits.length >= 7 && customerDigits.endsWith(digitsOnly.slice(-10))) ||
            (shippingDigits.length >= 7 && shippingDigits.endsWith(digitsOnly.slice(-10))));

    if (!emailMatches && !phoneMatches) {
        return null;
    }

    const [items] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM order_items WHERE order_id = ?',
        [order.id]
    );

    const formattedItems = items.map((item) => ({
        ...item,
        customizations: parseCustomizations(item.customizations),
    }));

    return { ...(order as unknown as Omit<OrderRecord, 'items'>), items: formattedItems };
}

export async function getOrderByNumber(orderNumber: string) {
    const [orders] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM orders WHERE order_number = ?',
        [orderNumber]
    );
    if (orders.length === 0) return null;
    return orders[0];
}

export async function updateOrderStatus(id: number, newStatus: string) {
    if (!VALID_STATUSES.includes(newStatus)) throw new Error('INVALID_STATUS');

    const [orders] = await pool.query<RowDataPacket[]>(
        'SELECT status, stock_deducted FROM orders WHERE id = ?',
        [id]
    );
    if (orders.length === 0) throw new Error('ORDER_NOT_FOUND');

    const currentStatus = orders[0].status;
    if (currentStatus === 'PENDING' && newStatus === 'CONFIRMED') {
        throw new Error('REQUIRE_PAYMENT_VERIFICATION');
    }

    const allowed = STATUS_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(newStatus)) {
        throw new Error(`INVALID_TRANSITION:${currentStatus}→${newStatus}`);
    }

    await pool.query('UPDATE orders SET status = ? WHERE id = ?', [newStatus, id]);
    return true;
}

export async function getDashboardStats() {
    const [[totalProducts]] = (await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS count FROM products')) as any;
    const [[activeProducts]] = (await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS count FROM products WHERE status = 'active'")) as any;
    const [[totalCustomers]] = (await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS count FROM customers')) as any;
    const [[totalOrders]] = (await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS count FROM orders')) as any;
    const [[pendingOrders]] = (await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS count FROM orders WHERE status = 'PENDING'")) as any;
    const [[pendingVerifications]] = (await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS count FROM payments WHERE payment_status = 'VERIFICATION_PENDING'")) as any;
    const [[successfulPayments]] = (await pool.query<RowDataPacket[]>(
        "SELECT COUNT(*) AS count FROM payments WHERE payment_status IN ('VERIFIED', 'SUCCESS')"
    )) as any;
    const [[revenue]] = (await pool.query<RowDataPacket[]>(
        "SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE payment_status IN ('VERIFIED', 'SUCCESS')"
    )) as any;

    return {
        total_products: totalProducts.count,
        active_products: activeProducts.count,
        total_customers: totalCustomers.count,
        total_orders: totalOrders.count,
        pending_orders: pendingOrders.count,
        pending_verifications: pendingVerifications.count,
        successful_payments: successfulPayments.count,
        total_revenue: Number(revenue.total),
    };
}
