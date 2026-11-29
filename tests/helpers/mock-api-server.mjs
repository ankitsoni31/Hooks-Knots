import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { z } from 'zod';
import crypto from 'crypto';
import QRCode from 'qrcode';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'playwright-mock-jwt-secret';
process.env.PAYMENT_PROOF_STORAGE_PROVIDER = 'mock';
process.env.EMAIL_MOCK_MODE = 'true';

const { detectValidatedImageFormat } = await import('../../backend/dist/middleware/upload.middleware.js');
const { signJwt, verifyJwt, signOrderAccessToken, verifyOrderAccessToken } = await import('../../backend/dist/utils/jwt.js');
const {
    buildPaymentReference,
    buildUpiAppUris,
    decodeUpiQrFromImageBuffer,
    parseAndValidateUpiUri,
    isValidMerchantCode,
    isValidUpiId,
} = await import('../../backend/dist/services/upiService.js');
const {
    generateOrderSubmittedEmailHtml,
    generatePaymentVerifiedEmailHtml,
    generatePaymentRejectedEmailHtml,
} = await import('../../backend/dist/utils/emailTemplates.js');

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_SIZE_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
        const ok = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.mimetype.toLowerCase());
        if (!ok) return cb(new Error('INVALID_FILE_TYPE'));
        cb(null, true);
    },
});

function createInitialState() {
    return {
        upiSettings: {
            upiId: 'hooksandknots.test@okaxis',
            businessName: 'Hooks & Knots',
            merchantCode: '',
            qrImageUrl: '',
        },
        admins: [
            { id: 1, email: 'admin@hooks-knots.com', password: 'admin123', first_name: 'Admin', last_name: 'User', role: 'admin', theme: 'light' },
        ],
        customers: [
            { id: 1, email: 'user@gmail.com', password: 'user123', first_name: 'Yash', last_name: 'User', phone: '9876543210' },
            { id: 2, email: 'other@gmail.com', password: 'user123', first_name: 'Riya', last_name: 'Sharma', phone: '9123456789' },
        ],
        categories: [
            { id: 1, name: 'Bouquets', slug: 'bouquets', description: 'Crochet bouquets', status: 'active', product_count: 2 },
            { id: 2, name: 'Plushies', slug: 'plushies', description: 'Handmade plushies', status: 'active', product_count: 1 },
        ],
        products: [
            {
                id: 1,
                category_id: 1,
                category_name: 'Bouquets',
                name: 'Crimson Rose Crochet Bouquet',
                slug: 'crimson-rose-crochet-bouquet',
                description: 'Hand-crocheted roses wrapped in kraft paper.',
                price: 1200,
                discount_price: 999,
                stock: 8,
                sku: 'HK-ROSE-01',
                status: 'active',
                featured: true,
                images: [{ id: 1, product_id: 1, file_path: '/images/product-rose-bouquet.png', alt_text: 'Rose Bouquet', is_primary: true, display_order: 1 }],
            },
            {
                id: 2,
                category_id: 2,
                category_name: 'Plushies',
                name: 'Cozy Bunny Plushie',
                slug: 'cozy-bunny-plushie',
                description: 'Soft handmade crochet bunny.',
                price: 750,
                discount_price: null,
                stock: 5,
                sku: 'HK-PLUSH-02',
                status: 'active',
                featured: true,
                images: [{ id: 2, product_id: 2, file_path: '/images/product-plushie.png', alt_text: 'Bunny Plushie', is_primary: true, display_order: 1 }],
            },
            {
                id: 3,
                category_id: 1,
                category_name: 'Bouquets',
                name: 'Archived Daisy',
                slug: 'archived-daisy',
                description: 'Inactive product',
                price: 500,
                discount_price: null,
                stock: 3,
                sku: 'HK-ARCH-03',
                status: 'inactive',
                featured: false,
                images: [],
            },
            {
                id: 4,
                category_id: 1,
                category_name: 'Bouquets',
                name: 'Limited Orchid Stem',
                slug: 'limited-orchid-stem',
                description: 'Small-batch handmade orchid stem.',
                price: 450,
                discount_price: null,
                stock: 0,
                sku: 'HK-ORCH-04',
                status: 'active',
                featured: false,
                images: [{ id: 4, product_id: 4, file_path: '/images/single-stem-crochet-tulip.jpg', alt_text: 'Orchid Stem', is_primary: true, display_order: 1 }],
            },
        ],
        reviews: [],
        stockAlerts: [],
        inquiries: [],
        nextReviewId: 1,
        nextInquiryId: 1,
        coupons: [
            { id: 1, code: 'CROCHET20', discount_type: 'PERCENTAGE', discount_value: 20, min_order_amount: 500, max_discount_amount: 400, usage_limit: 100, used_count: 0, is_active: true },
            { id: 2, code: 'FLAT100', discount_type: 'FIXED', discount_value: 100, min_order_amount: 300, max_discount_amount: null, usage_limit: 50, used_count: 0, is_active: true },
        ],
        orders: [],
        orderItems: [],
        payments: [],
        auditLogs: [],
        proofBlobs: new Map(),
        emails: [],
        nextOrderId: 1,
        nextPaymentId: 1,
        nextAuditId: 1,
    };
}

let state = createInitialState();

function getBearer(req) {
    const h = req.headers.authorization;
    if (h?.startsWith('Bearer ')) return h.slice(7);
    return null;
}

function getCustomerAuth(req) {
    const token = getBearer(req);
    if (!token) return null;
    try {
        const decoded = verifyJwt(token);
        if (decoded && decoded.tokenType === 'customer') return decoded;
    } catch {}
    return null;
}

function requireAdmin(req, res, next) {
    const token = getBearer(req);
    if (!token) return res.status(401).json({ success: false, message: 'Authentication required' });
    try {
        const decoded = verifyJwt(token);
        if (!decoded || decoded.tokenType !== 'admin') {
            return res.status(403).json({ success: false, message: 'Admin authorization required' });
        }
        req.admin = decoded;
        return next();
    } catch {
        return res.status(401).json({ success: false, message: 'Authentication required' });
    }
}

async function buildUpiPayload(amount, orderNumber, paymentReference) {
    const { upiId, businessName, merchantCode } = state.upiSettings;
    const formattedAmount = Number(amount).toFixed(2);
    const configured = isValidUpiId(upiId) && Number(formattedAmount) > 0;
    const resolvedRef = paymentReference || buildPaymentReference(orderNumber);
    const mc = merchantCode && isValidMerchantCode(merchantCode) ? merchantCode.trim() : null;

    let upiUri = null;
    let appUris = null;
    let qrDataUrl = null;
    if (configured) {
        const parts = [
            `pa=${upiId}`,
            `pn=${encodeURIComponent(businessName)}`,
        ];
        if (mc) parts.push(`mc=${encodeURIComponent(mc)}`);
        parts.push(`tr=${encodeURIComponent(resolvedRef)}`);
        parts.push(`tn=${encodeURIComponent(`Order ${orderNumber}`)}`);
        parts.push(`am=${encodeURIComponent(formattedAmount)}`);
        parts.push('cu=INR');
        const queryString = parts.join('&');
        appUris = buildUpiAppUris(queryString);
        upiUri = appUris.generic;
        qrDataUrl = await QRCode.toDataURL(upiUri, { width: 360, margin: 2 });
    }
    return {
        configured,
        upiId,
        businessName,
        merchantCode: mc,
        qrImageUrl: null,
        qrDataUrl,
        upiUri,
        appUris,
        paymentReference: configured ? resolvedRef : null,
        amount: Number(formattedAmount),
        currency: 'INR',
        orderNumber,
    };
}

function isOrderExpired(order, payment) {
    if (order.status === 'EXPIRED') return true;
    if (order.status !== 'PENDING') return false;
    if (payment && payment.payment_status && payment.payment_status !== 'PENDING') return false;
    if (!order.payment_expires_at) return false;
    return new Date(order.payment_expires_at).getTime() <= Date.now();
}

app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'ok', database: 'mock', storageProvider: 'mock' });
});

app.post('/api/__test/reset', (_req, res) => {
    state = createInitialState();
    res.json({ success: true });
});

app.post('/api/__test/expire-order/:id', (req, res) => {
    const order = state.orders.find((o) => o.id === Number(req.params.id));
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    order.payment_expires_at = new Date(Date.now() - 60_000).toISOString();
    res.json({ success: true });
});

app.get('/api/__test/state', (_req, res) => {
    res.json({
        success: true,
        data: {
            products: state.products,
            orders: state.orders,
            payments: state.payments,
            auditLogs: state.auditLogs,
            emails: state.emails,
        },
    });
});

// Storefront catalog
app.get('/api/categories', (_req, res) => res.json({ success: true, data: state.categories }));
app.get('/api/products', (req, res) => {
    const active = state.products.filter((p) => p.status === 'active');
    const featured = req.query.featured === 'true' ? active.filter((p) => p.featured) : active;
    res.json({ success: true, data: { items: featured, pagination: { page: 1, limit: 20, total: featured.length, totalPages: 1 } } });
});
app.get('/api/products/:id', (req, res) => {
    const key = String(req.params.id || '');
    const prod = state.products.find(
        (p) => (p.id === Number(key) || p.slug === key) && p.status === 'active'
    );
    if (!prod) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, data: prod });
});

app.get('/api/reviews/featured', (_req, res) => {
    res.json({ success: true, data: state.reviews.filter((r) => r.status === 'APPROVED') });
});

app.get('/api/products/:id/reviews', (req, res) => {
    const key = String(req.params.id || '');
    const prod = state.products.find((p) => (p.id === Number(key) || p.slug === key) && p.status === 'active');
    if (!prod) return res.status(404).json({ success: false, message: 'Product not found' });
    const items = state.reviews.filter((r) => r.product_id === prod.id && r.status === 'APPROVED');
    const avg = items.length ? Math.round((items.reduce((s, r) => s + r.rating, 0) / items.length) * 10) / 10 : 0;
    res.json({ success: true, data: { items, average_rating: avg, review_count: items.length } });
});

app.post('/api/products/:id/reviews', upload.single('photo'), (req, res) => {
    const key = String(req.params.id || '');
    const prod = state.products.find((p) => (p.id === Number(key) || p.slug === key) && p.status === 'active');
    if (!prod) return res.status(404).json({ success: false, message: 'Product not found' });
    const rev = {
        id: state.nextReviewId++,
        product_id: prod.id,
        product_name: prod.name,
        product_slug: prod.slug,
        reviewer_name: String(req.body.reviewer_name || 'Guest').trim(),
        reviewer_email: String(req.body.reviewer_email || '').trim().toLowerCase(),
        reviewer_location: req.body.reviewer_location || null,
        rating: Number(req.body.rating || 5),
        title: req.body.title || null,
        comment: String(req.body.comment || '').trim(),
        photo_path: null,
        is_verified_buyer: state.orders.some(
            (o) => o.email === String(req.body.reviewer_email || '').trim().toLowerCase() && ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(o.status)
        ),
        status: 'PENDING',
        created_at: new Date().toISOString(),
    };
    state.reviews.push(rev);
    res.status(201).json({ success: true, data: rev, message: 'Thank you! Your review has been submitted and will appear once approved by our team.' });
});

app.post('/api/products/:id/stock-alert', (req, res) => {
    const key = String(req.params.id || '');
    const prod = state.products.find((p) => (p.id === Number(key) || p.slug === key) && p.status === 'active');
    if (!prod) return res.status(404).json({ success: false, message: 'Product not found' });
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email.includes('@')) return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
    state.stockAlerts.push({ product_id: prod.id, email, status: 'ACTIVE' });
    res.status(201).json({ success: true, message: `You're on the waitlist! We'll email you as soon as ${prod.name} is back in stock.` });
});

app.post('/api/inquiries', (req, res) => {
    const inq = {
        id: state.nextInquiryId++,
        name: String(req.body.name || '').trim(),
        email: String(req.body.email || '').trim(),
        phone: String(req.body.phone || '').trim(),
        occasion: req.body.occasion || null,
        product_interest: req.body.product_interest || null,
        estimated_quantity: Number(req.body.estimated_quantity || 10),
        budget_range: req.body.budget_range || null,
        needed_by_date: req.body.needed_by_date || null,
        notes: String(req.body.notes || '').trim(),
        status: 'NEW',
        admin_notes: null,
        created_at: new Date().toISOString(),
    };
    state.inquiries.push(inq);
    res.status(201).json({ success: true, data: inq, message: 'Thank you! Your custom & bulk order inquiry has been received. We will reply within 24 hours.' });
});

// Customer auth
app.post('/api/auth/user/login', (req, res) => {
    const { email, password } = req.body;
    const user = state.customers.find((c) => c.email === email && c.password === password);
    if (!user) return res.status(401).json({ success: false, message: 'Invalid email or password' });
    const token = signJwt({ id: user.id, email: user.email, name: `${user.first_name} ${user.last_name}`, tokenType: 'customer' });
    res.json({ success: true, data: { token, user: { id: user.id, email: user.email, first_name: user.first_name, last_name: user.last_name, phone: user.phone } } });
});

app.get('/api/auth/user/me', (req, res) => {
    const auth = getCustomerAuth(req);
    if (!auth) return res.status(401).json({ success: false, message: 'Authentication required' });
    const user = state.customers.find((c) => c.id === auth.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, data: { user: { id: user.id, email: user.email, first_name: user.first_name, last_name: user.last_name, phone: user.phone } } });
});

app.get('/api/user/orders', (req, res) => {
    const auth = getCustomerAuth(req);
    if (!auth) return res.status(401).json({ success: false, message: 'Authentication required' });
    const orders = state.orders
        .filter((o) => o.customer_id === auth.id)
        .map((o) => ({
            ...o,
            items: state.orderItems.filter((i) => i.order_id === o.id),
            payment: state.payments.find((p) => p.order_id === o.id) || null,
        }));
    res.json({ success: true, data: { orders } });
});

// Coupons
app.post('/api/coupons/validate', (req, res) => {
    const { code, subtotal } = req.body;
    const c = state.coupons.find((cp) => cp.code === String(code || '').trim().toUpperCase() && cp.is_active);
    if (!c) return res.status(404).json({ success: false, message: 'Invalid coupon code' });
    if (c.min_order_amount && Number(subtotal) < c.min_order_amount) {
        return res.status(400).json({ success: false, message: `Minimum order amount of ₹${c.min_order_amount} required` });
    }
    let discount = c.discount_type === 'PERCENTAGE' ? Number(subtotal) * (c.discount_value / 100) : c.discount_value;
    if (c.max_discount_amount && discount > c.max_discount_amount) discount = c.max_discount_amount;
    discount = Math.min(Number(subtotal), Math.round(discount * 100) / 100);
    res.json({ success: true, data: { id: c.id, code: c.code, discount_amount: discount } });
});

// Orders
const createOrderSchema = z.object({
    idempotency_key: z.string().trim().min(8).max(100).optional(),
    customer: z.object({
        first_name: z.string().trim().min(1, 'First name is required'),
        last_name: z.string().trim().min(1, 'Last name is required'),
        email: z.string().trim().email('Valid email address is required'),
        phone: z.string().trim().min(7, 'Valid contact number is required'),
    }),
    address: z.object({
        full_name: z.string().trim().min(1, 'Recipient full name is required'),
        phone: z.string().trim().min(7, 'Delivery contact number is required'),
        address_line: z.string().trim().min(5, 'Complete delivery address is required'),
        city: z.string().trim().min(1, 'City is required'),
        state: z.string().trim().min(1, 'State is required'),
        pincode: z.string().trim().min(4, 'Valid PIN code is required'),
        country: z.string().trim().min(1, 'Country is required'),
    }),
    items: z.array(z.object({
        product_id: z.coerce.number().int().positive('Invalid product'),
        quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(100),
        customizations: z.object({
            yarn_color: z.string().optional(),
            wrapping_style: z.string().optional(),
            gift_note: z.string().optional(),
        }).optional(),
    })).min(1),
    coupon_code: z.string().trim().optional(),
});

app.post('/api/orders', async (req, res) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ success: false, message: parsed.error.issues[0].message });
    }
    const data = parsed.data;
    const auth = getCustomerAuth(req);

    if (data.idempotency_key) {
        const existing = state.orders.find((o) => o.idempotency_key === data.idempotency_key);
        if (existing) {
            const p = state.payments.find((pay) => pay.order_id === existing.id);
            const upi = await buildUpiPayload(existing.total, existing.order_number, p.upi_reference);
            const orderAccessToken = signOrderAccessToken({ orderId: existing.id, orderNumber: existing.order_number, customerId: existing.customer_id });
            return res.status(200).json({
                success: true,
                message: 'Existing pending order retrieved',
                data: {
                    orderId: existing.id,
                    orderNumber: existing.order_number,
                    paymentId: p.id,
                    paymentStatus: p.payment_status,
                    orderStatus: existing.status,
                    paymentReference: p.upi_reference,
                    paymentExpiresAt: existing.payment_expires_at,
                    subtotal: existing.subtotal,
                    discount: existing.discount,
                    shipping: existing.shipping,
                    total: existing.total,
                    currency: 'INR',
                    orderAccessToken,
                    upi,
                },
            });
        }
    }

    let customerId = auth?.id;
    if (!customerId) {
        let existingCust = state.customers.find((c) => c.email === data.customer.email);
        if (!existingCust) {
            existingCust = { id: state.customers.length + 1, ...data.customer, password: '' };
            state.customers.push(existingCust);
        }
        customerId = existingCust.id;
    }

    let subtotal = 0;
    const itemsToSave = [];
    for (const item of data.items) {
        const prod = state.products.find((p) => p.id === item.product_id);
        if (!prod) return res.status(404).json({ success: false, message: 'Product not found' });
        if (prod.status !== 'active') return res.status(400).json({ success: false, message: `Product "${prod.name}" is currently unavailable` });
        if (prod.stock < item.quantity) return res.status(400).json({ success: false, message: `Insufficient stock for "${prod.name}"` });
        const unitPrice = prod.discount_price && prod.discount_price > 0 ? prod.discount_price : prod.price;
        const totalPrice = Math.round(unitPrice * item.quantity * 100) / 100;
        subtotal += totalPrice;
        itemsToSave.push({ product_id: prod.id, product_name: prod.name, product_sku: prod.sku, unit_price: unitPrice, quantity: item.quantity, total_price: totalPrice, customizations: item.customizations || null });
    }

    let discount = 0;
    if (data.coupon_code) {
        const coupon = state.coupons.find((c) => c.code === data.coupon_code.toUpperCase() && c.is_active);
        if (!coupon) return res.status(400).json({ success: false, message: 'Invalid coupon code' });
        if (coupon.min_order_amount && subtotal < coupon.min_order_amount) {
            return res.status(400).json({ success: false, message: `Minimum order amount of ₹${coupon.min_order_amount} required` });
        }
        discount = coupon.discount_type === 'PERCENTAGE' ? subtotal * (coupon.discount_value / 100) : coupon.discount_value;
        if (coupon.max_discount_amount && discount > coupon.max_discount_amount) discount = coupon.max_discount_amount;
        discount = Math.min(subtotal, Math.round(discount * 100) / 100);
        coupon.used_count += 1;
    }

    const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
    const orderId = state.nextOrderId++;
    const orderNumber = `HK-20261128-${1000 + orderId}`;

    const order = {
        id: orderId,
        customer_id: customerId,
        order_number: orderNumber,
        idempotency_key: data.idempotency_key || null,
        status: 'PENDING',
        stock_deducted: false,
        subtotal,
        discount,
        shipping: 0,
        total,
        first_name: data.customer.first_name,
        last_name: data.customer.last_name,
        email: data.customer.email,
        customer_phone: data.customer.phone,
        shipping_name: data.address.full_name,
        shipping_phone: data.address.phone,
        shipping_address: data.address.address_line,
        shipping_city: data.address.city,
        shipping_state: data.address.state,
        shipping_pincode: data.address.pincode,
        shipping_country: data.address.country,
        placed_at: new Date().toISOString(),
        payment_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };
    state.orders.push(order);
    itemsToSave.forEach((it, idx) => state.orderItems.push({ id: state.orderItems.length + idx + 1, order_id: orderId, ...it }));

    const paymentId = state.nextPaymentId++;
    const upiReference = buildPaymentReference(orderNumber, paymentId);
    state.payments.push({
        id: paymentId,
        order_id: orderId,
        customer_id: customerId,
        order_number: orderNumber,
        first_name: order.first_name,
        last_name: order.last_name,
        email: order.email,
        phone: order.customer_phone,
        payment_method: 'UPI_MANUAL',
        initiation_method: 'UPI_QR',
        initiation_app: null,
        initiated_at: new Date().toISOString(),
        is_legacy_gateway: false,
        legacy_reference: null,
        amount: total,
        currency: 'INR',
        payment_status: 'PENDING',
        order_status: 'PENDING',
        upi_transaction_id: null,
        upi_reference: upiReference,
        has_proof: false,
        submitted_at: null,
        verified_at: null,
        verified_by_admin_id: null,
        verified_by_name: null,
        rejected_at: null,
        rejected_by_admin_id: null,
        rejected_by_name: null,
        rejection_reason: null,
        created_at: new Date().toISOString(),
        shipping_name: order.shipping_name,
        shipping_phone: order.shipping_phone,
        shipping_address: order.shipping_address,
        shipping_city: order.shipping_city,
        shipping_state: order.shipping_state,
        shipping_pincode: order.shipping_pincode,
        shipping_country: order.shipping_country,
    });

    const upi = await buildUpiPayload(total, orderNumber, upiReference);
    const orderAccessToken = signOrderAccessToken({ orderId, orderNumber, customerId });
    res.status(201).json({
        success: true,
        message: 'Order created',
        data: { orderId, orderNumber, paymentId, paymentStatus: 'PENDING', orderStatus: 'PENDING', paymentReference: upiReference, paymentExpiresAt: order.payment_expires_at, subtotal, discount, shipping: 0, total, currency: 'INR', orderAccessToken, upi },
    });
});

app.get('/api/orders/:id', async (req, res) => {
    const id = Number(req.params.id);
    const order = state.orders.find((o) => o.id === id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    const auth = getCustomerAuth(req);
    const tokenPayload = req.headers['x-order-access-token'] ? verifyOrderAccessToken(String(req.headers['x-order-access-token'])) : null;
    if (!auth && !tokenPayload) return res.status(401).json({ success: false, message: 'Authentication required' });
    if (auth && order.customer_id !== auth.id) return res.status(403).json({ success: false, message: 'Forbidden' });
    if (!auth && (!tokenPayload || tokenPayload.orderId !== order.id)) return res.status(403).json({ success: false, message: 'Forbidden' });

    const payment = state.payments.find((p) => p.order_id === id) || null;
    const expired = isOrderExpired(order, payment);
    const canGenerate = order.status === 'PENDING' && !expired && Number(order.total) > 0 && (!payment || payment.payment_status === 'PENDING' || payment.payment_status === 'REJECTED');
    const upi = canGenerate ? await buildUpiPayload(order.total, order.order_number, payment?.upi_reference) : null;
    res.json({ success: true, data: { ...order, expired, items: state.orderItems.filter((i) => i.order_id === id), payment, upi } });
});

// UPI Config & Initiation & Proof Submission
app.get('/api/payments/upi/config', (_req, res) => {
    res.json({ success: true, data: { configured: isValidUpiId(state.upiSettings.upiId), upiId: state.upiSettings.upiId, businessName: state.upiSettings.businessName, merchantCode: state.upiSettings.merchantCode || null } });
});

app.post('/api/payments/upi/initiate', async (req, res) => {
    const orderId = Number(req.body.order_id);
    const initiationMethod = req.body.initiation_method === 'UPI_INTENT' ? 'UPI_INTENT' : 'UPI_QR';
    const initiationApp = req.body.initiation_app ? String(req.body.initiation_app).trim().slice(0, 40) : null;
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const auth = getCustomerAuth(req);
    const tokenStr = req.headers['x-order-access-token'] || req.body.order_access_token;
    const tokenPayload = tokenStr ? verifyOrderAccessToken(String(tokenStr)) : null;
    if (!auth && !tokenPayload) return res.status(401).json({ success: false, message: 'Authentication required' });
    if (auth && order.customer_id !== auth.id) return res.status(403).json({ success: false, message: 'Forbidden' });
    if (!auth && (!tokenPayload || tokenPayload.orderId !== order.id)) return res.status(403).json({ success: false, message: 'Forbidden' });

    const payment = state.payments.find((p) => p.order_id === orderId);
    if (order.status !== 'PENDING') return res.status(400).json({ success: false, message: 'Order is not eligible for payment initiation' });
    if (isOrderExpired(order, payment)) return res.status(410).json({ success: false, message: 'This order payment window has expired.' });
    if (payment.payment_status === 'VERIFIED' || payment.payment_status === 'SUCCESS') return res.status(409).json({ success: false, message: 'Payment already verified' });
    if (payment.payment_status === 'VERIFICATION_PENDING') return res.status(409).json({ success: false, message: 'Payment proof already pending verification' });

    payment.initiation_method = initiationMethod;
    payment.initiation_app = initiationApp;
    payment.initiated_at = new Date().toISOString();
    state.auditLogs.push({
        id: state.nextAuditId++,
        payment_id: payment.id,
        order_id: orderId,
        action: initiationMethod === 'UPI_INTENT' ? 'INITIATED_INTENT' : 'INITIATED_QR',
        previous_status: payment.payment_status,
        new_status: payment.payment_status,
        actor_type: 'CUSTOMER',
        actor_id: order.customer_id,
        notes: `Method: ${initiationMethod}`,
        created_at: new Date().toISOString(),
    });
    const upi = await buildUpiPayload(order.total, order.order_number, payment.upi_reference);
    res.json({
        success: true,
        data: {
            paymentId: payment.id,
            orderId: order.id,
            orderNumber: order.order_number,
            paymentStatus: payment.payment_status,
            orderStatus: order.status,
            initiationMethod,
            initiationApp,
            paymentReference: payment.upi_reference,
            upi,
        },
    });
});

app.post('/api/payments/upi/submit', (req, res, next) => {
    upload.single('screenshot')(req, res, (err) => {
        if (!err) return next();
        if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ success: false, message: 'Screenshot exceeds maximum allowed size of 5MB' });
        return res.status(400).json({ success: false, message: 'Invalid file format. Only JPEG, JPG, PNG, and WEBP screenshots are allowed.' });
    });
}, (req, res) => {
    const orderId = Number(req.body.order_id);
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const auth = getCustomerAuth(req);
    const tokenStr = req.headers['x-order-access-token'] || req.body.order_access_token;
    const tokenPayload = tokenStr ? verifyOrderAccessToken(String(tokenStr)) : null;
    if (!auth && !tokenPayload) return res.status(401).json({ success: false, message: 'Authentication required' });
    if (auth && order.customer_id !== auth.id) return res.status(403).json({ success: false, message: 'Forbidden' });
    if (!auth && (!tokenPayload || tokenPayload.orderId !== order.id)) return res.status(403).json({ success: false, message: 'Forbidden' });

    if (order.status !== 'PENDING') return res.status(400).json({ success: false, message: 'This order is no longer eligible for payment proof submission.' });

    if (!req.file?.buffer) return res.status(400).json({ success: false, message: 'Payment screenshot is required' });
    const detected = detectValidatedImageFormat(req.file.buffer, req.file.mimetype);
    if (!detected) return res.status(400).json({ success: false, message: 'Invalid screenshot file. Only genuine JPEG, JPG, PNG, or WEBP images are accepted.' });

    const payment = state.payments.find((p) => p.order_id === orderId);
    if (isOrderExpired(order, payment)) {
        return res.status(410).json({ success: false, message: 'This order payment window has expired. Please place a new order.' });
    }
    if (payment.payment_status === 'VERIFICATION_PENDING') {
        return res.status(409).json({ success: false, message: 'Payment proof has already been submitted and is awaiting verification.' });
    }
    if (payment.payment_status === 'VERIFIED') {
        return res.status(409).json({ success: false, message: 'This order payment has already been verified.' });
    }

    const cleanTxnId = req.body.upi_transaction_id ? String(req.body.upi_transaction_id).trim() : null;
    if (cleanTxnId && state.payments.some((p) => p.order_id !== orderId && p.upi_transaction_id === cleanTxnId && ['VERIFICATION_PENDING', 'VERIFIED', 'SUCCESS'].includes(p.payment_status))) {
        return res.status(409).json({ success: false, message: 'This UPI transaction reference ID has already been submitted for another order.' });
    }

    const prevStatus = payment.payment_status;
    payment.payment_status = 'VERIFICATION_PENDING';
    if (req.body.initiation_method === 'UPI_INTENT' || req.body.initiation_method === 'UPI_QR') {
        payment.initiation_method = req.body.initiation_method;
    }
    if (req.body.initiation_app) {
        payment.initiation_app = String(req.body.initiation_app).trim().slice(0, 40);
    }
    payment.upi_transaction_id = cleanTxnId;
    payment.has_proof = true;
    payment.screenshot_mime = detected.mime;
    payment.screenshot_size = req.file.buffer.length;
    payment.submitted_at = new Date().toISOString();
    payment.rejection_reason = null;
    state.proofBlobs.set(payment.id, { buffer: req.file.buffer, mime: detected.mime });
    state.auditLogs.push({
        id: state.nextAuditId++,
        payment_id: payment.id,
        order_id: orderId,
        action: prevStatus === 'REJECTED' ? 'RESUBMITTED' : 'SUBMITTED',
        previous_status: prevStatus,
        new_status: 'VERIFICATION_PENDING',
        actor_type: 'CUSTOMER',
        actor_id: order.customer_id,
        notes: payment.upi_transaction_id || 'Screenshot submitted',
        created_at: new Date().toISOString(),
    });

    const items = state.orderItems.filter((i) => i.order_id === orderId);
    const html = generateOrderSubmittedEmailHtml({ ...order, items }, payment);
    state.emails.push({
        type: 'ORDER_SUBMITTED',
        to: order.email,
        subject: `Your Hooks & Knots Order Has Been Received — ${order.order_number}`,
        html,
    });

    res.json({
        success: true,
        message: 'Payment proof submitted',
        data: {
            paymentId: payment.id,
            orderNumber: order.order_number,
            paymentStatus: 'VERIFICATION_PENDING',
            orderStatus: 'PENDING',
            emailNotification: { delivered: true, mode: 'mock' },
        },
    });
});

// Admin Auth & Endpoints
app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    const admin = state.admins.find((a) => a.email === email && a.password === password);
    if (!admin) return res.status(401).json({ success: false, message: 'Invalid email or password' });
    const token = signJwt({ id: admin.id, email: admin.email, name: `${admin.first_name} ${admin.last_name}`, role: 'admin', tokenType: 'admin' });
    res.json({ success: true, data: { token, admin: { id: admin.id, email: admin.email, first_name: admin.first_name, last_name: admin.last_name, theme: admin.theme } } });
});

app.get('/api/auth/me', requireAdmin, (req, res) => {
    const admin = state.admins.find((a) => a.id === req.admin.id);
    res.json({ success: true, data: { admin } });
});

app.post('/api/auth/logout', (_req, res) => res.json({ success: true, data: {} }));

app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const verified = state.payments.filter((p) => p.payment_status === 'VERIFIED');
    res.json({
        success: true,
        data: {
            total_products: state.products.length,
            active_products: state.products.filter((p) => p.status === 'active').length,
            total_customers: state.customers.length,
            total_orders: state.orders.length,
            pending_orders: state.orders.filter((o) => o.status === 'PENDING').length,
            pending_verifications: state.payments.filter((p) => p.payment_status === 'VERIFICATION_PENDING').length,
            successful_payments: verified.length,
            total_revenue: verified.reduce((s, p) => s + p.amount, 0),
        },
    });
});

app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    res.json({ success: true, data: { items: state.orders, pagination: { page: 1, limit: 20, total: state.orders.length, totalPages: 1 } } });
});

app.get('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const order = state.orders.find((o) => o.id === id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    res.json({
        success: true,
        data: {
            ...order,
            items: state.orderItems.filter((i) => i.order_id === id),
            payment: state.payments.find((p) => p.order_id === id) || null,
        },
    });
});

app.put('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;
    const order = state.orders.find((o) => o.id === id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if (order.status === 'PENDING' && status === 'CONFIRMED') {
        return res.status(400).json({ success: false, message: 'Pending orders can only be confirmed by verifying payment in the Payments panel' });
    }
    const transitions = { PENDING: ['CANCELLED'], CONFIRMED: ['PROCESSING', 'CANCELLED'], PROCESSING: ['SHIPPED'], SHIPPED: ['DELIVERED'], DELIVERED: [], CANCELLED: [] };
    if (!transitions[order.status]?.includes(status)) {
        return res.status(400).json({ success: false, message: `Invalid status transition: ${order.status}→${status}` });
    }
    order.status = status;
    const pay = state.payments.find((p) => p.order_id === id);
    if (pay) pay.order_status = status;
    res.json({ success: true, data: null, message: 'Order status updated' });
});

app.get('/api/admin/payments', requireAdmin, (req, res) => {
    let list = [...state.payments];
    if (req.query.status) list = list.filter((p) => p.payment_status === req.query.status);
    if (req.query.search) {
        const q = String(req.query.search).toLowerCase();
        list = list.filter((p) =>
            p.order_number.toLowerCase().includes(q) ||
            `${p.first_name} ${p.last_name}`.toLowerCase().includes(q) ||
            p.email.toLowerCase().includes(q) ||
            (p.upi_transaction_id || '').toLowerCase().includes(q)
        );
    }
    const status_counts = {};
    for (const p of state.payments) status_counts[p.payment_status] = (status_counts[p.payment_status] || 0) + 1;
    res.json({ success: true, data: { items: list, status_counts, pagination: { page: 1, limit: 20, total: list.length, totalPages: 1 } } });
});

app.get('/api/admin/payments/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const p = state.payments.find((pay) => pay.id === id);
    if (!p) return res.status(404).json({ success: false, message: 'Payment not found' });
    const o = state.orders.find((ord) => ord.id === p.order_id);
    res.json({
        success: true,
        data: {
            ...p,
            order_subtotal: o.subtotal,
            order_discount: o.discount,
            order_shipping: o.shipping,
            order_total: o.total,
            items: state.orderItems.filter((i) => i.order_id === o.id),
            audit_logs: state.auditLogs.filter((l) => l.payment_id === id),
        },
    });
});

app.get('/api/admin/payments/:id/proof', requireAdmin, (req, res) => {
    const blob = state.proofBlobs.get(Number(req.params.id));
    if (!blob) return res.status(404).json({ success: false, message: 'Not found' });
    res.setHeader('Content-Type', blob.mime);
    res.send(blob.buffer);
});

app.post('/api/admin/payments/:id/verify', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const payment = state.payments.find((p) => p.id === id);
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });
    const order = state.orders.find((o) => o.id === payment.order_id);
    if (payment.payment_status === 'VERIFIED' && order.stock_deducted) {
        return res.json({ success: true, data: { alreadyVerified: true, orderNumber: order.order_number, emailDelivery: null } });
    }
    if (payment.payment_status !== 'VERIFICATION_PENDING' || order.status !== 'PENDING') {
        return res.status(400).json({ success: false, message: 'Payment is not verifiable' });
    }
    const items = state.orderItems.filter((i) => i.order_id === order.id);
    for (const item of items) {
        const prod = state.products.find((pr) => pr.id === item.product_id);
        if (!prod || prod.stock < item.quantity) {
            return res.status(409).json({ success: false, message: `Insufficient stock for "${prod?.name || item.product_id}"` });
        }
    }
    for (const item of items) {
        const prod = state.products.find((pr) => pr.id === item.product_id);
        prod.stock -= item.quantity;
    }
    order.status = 'CONFIRMED';
    order.stock_deducted = true;
    payment.order_status = 'CONFIRMED';
    payment.payment_status = 'VERIFIED';
    payment.verified_at = new Date().toISOString();
    payment.verified_by_admin_id = req.admin.id;
    payment.verified_by_name = 'Admin User';
    state.auditLogs.push({
        id: state.nextAuditId++,
        payment_id: id,
        order_id: order.id,
        action: 'VERIFIED',
        previous_status: 'VERIFICATION_PENDING',
        new_status: 'VERIFIED',
        actor_type: 'ADMIN',
        actor_id: req.admin.id,
        notes: 'Manual payment verification confirmed',
        created_at: new Date().toISOString(),
    });
    const html = generatePaymentVerifiedEmailHtml({ ...order, items }, payment);
    state.emails.push({
        type: 'PAYMENT_VERIFIED',
        to: order.email,
        subject: `Payment Confirmed — Hooks & Knots Order ${order.order_number}`,
        html,
    });
    res.json({ success: true, data: { alreadyVerified: false, orderNumber: order.order_number, emailDelivery: { delivered: true, mode: 'mock' } } });
});

app.post('/api/admin/payments/:id/reject', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const reason = String(req.body.rejection_reason ?? req.body.reason ?? '').trim();
    if (reason.length < 3) return res.status(400).json({ success: false, message: 'Rejection reason must be at least 3 characters' });
    const payment = state.payments.find((p) => p.id === id);
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });
    const order = state.orders.find((o) => o.id === payment.order_id);
    if (payment.payment_status !== 'VERIFICATION_PENDING') return res.status(400).json({ success: false, message: 'Payment is not awaiting verification' });

    payment.payment_status = 'REJECTED';
    payment.rejected_at = new Date().toISOString();
    payment.rejected_by_admin_id = req.admin.id;
    payment.rejection_reason = reason;
    state.auditLogs.push({
        id: state.nextAuditId++,
        payment_id: id,
        order_id: order.id,
        action: 'REJECTED',
        previous_status: 'VERIFICATION_PENDING',
        new_status: 'REJECTED',
        actor_type: 'ADMIN',
        actor_id: req.admin.id,
        notes: reason,
        created_at: new Date().toISOString(),
    });
    const items = state.orderItems.filter((i) => i.order_id === order.id);
    const html = generatePaymentRejectedEmailHtml({ ...order, items }, reason);
    state.emails.push({
        type: 'PAYMENT_REJECTED',
        to: order.email,
        subject: `Payment Verification Update — Hooks & Knots Order ${order.order_number}`,
        html,
    });
    res.json({ success: true, data: { orderNumber: order.order_number, emailDelivery: { delivered: true, mode: 'mock' } } });
});

app.get('/api/admin/settings/upi', requireAdmin, (_req, res) => {
    res.json({
        success: true,
        data: {
            upi_id: state.upiSettings.upiId,
            upi_business_name: state.upiSettings.businessName,
            upi_merchant_code: state.upiSettings.merchantCode || '',
            upi_qr_image_url: state.upiSettings.qrImageUrl,
            configured: isValidUpiId(state.upiSettings.upiId),
            has_original_qr_image: Boolean(state.upiSettings.qrImageUrl),
        },
    });
});

app.post('/api/admin/settings/upi/qr-image', requireAdmin, upload.single('qr_image'), (req, res) => {
    if (!req.file?.buffer) return res.status(400).json({ success: false, message: 'QR image file required' });
    const detected = detectValidatedImageFormat(req.file.buffer, req.file.mimetype);
    if (!detected) return res.status(400).json({ success: false, message: 'Invalid image format' });
    const decoded = decodeUpiQrFromImageBuffer(req.file.buffer, detected.mime);
    const clientUri = typeof req.body.client_decoded_uri === 'string' ? req.body.client_decoded_uri.trim() : '';
    const decodedUri = decoded.decodedText || clientUri || null;
    const analysis = decoded.analysis || (decodedUri ? parseAndValidateUpiUri(decodedUri) : null);
    res.json({
        success: true,
        message: decoded.message,
        data: {
            qr_image_url: '/uploads/upi/mock_qr' + detected.ext,
            decoded_uri: decodedUri,
            analysis,
        },
    });
});

app.post('/api/admin/settings/upi/parse-uri', requireAdmin, (req, res) => {
    const uri = String(req.body.uri || '').trim();
    const analysis = parseAndValidateUpiUri(uri);
    res.json({ success: true, data: { analysis } });
});

app.post('/api/orders/track', async (req, res) => {
    const orderNum = String(req.body.order_number || '').trim().toLowerCase();
    const contact = String(req.body.contact || '').trim().toLowerCase();
    const order = state.orders.find(
        (o) =>
            o.order_number.toLowerCase() === orderNum &&
            (o.email.toLowerCase() === contact || String(o.shipping_phone || '').endsWith(contact.replace(/\D/g, '').slice(-10)))
    );
    if (!order) return res.status(404).json({ success: false, message: 'No matching order found for that Order Number and Email / Phone combination.' });
    const payment = state.payments.find((p) => p.order_id === order.id) || null;
    const expired = isOrderExpired(order, payment);
    const canResubmit = order.status === 'PENDING' && !expired && (!payment || payment.payment_status === 'PENDING' || payment.payment_status === 'REJECTED');
    const orderAccessToken = canResubmit
        ? signOrderAccessToken({ orderId: order.id, orderNumber: order.order_number, customerId: order.customer_id })
        : undefined;
    res.json({
        success: true,
        data: {
            ...order,
            expired,
            items: state.orderItems.filter((i) => i.order_id === order.id),
            payment,
            canResubmit,
            orderAccessToken,
            upi: canResubmit ? await buildUpiPayload(order.total, order.order_number, payment?.upi_reference) : null,
        },
    });
});

app.get('/api/admin/reviews', requireAdmin, (req, res) => {
    const status = String(req.query.status || '');
    const items = status ? state.reviews.filter((r) => r.status === status) : state.reviews;
    res.json({ success: true, data: { items, pagination: { page: 1, limit: 30, total: items.length, totalPages: 1 } } });
});

app.put('/api/admin/reviews/:id/status', requireAdmin, (req, res) => {
    const rev = state.reviews.find((r) => r.id === Number(req.params.id));
    if (!rev) return res.status(404).json({ success: false, message: 'Review not found' });
    rev.status = req.body.status;
    res.json({ success: true, data: rev });
});

app.delete('/api/admin/reviews/:id', requireAdmin, (req, res) => {
    state.reviews = state.reviews.filter((r) => r.id !== Number(req.params.id));
    res.json({ success: true });
});

app.get('/api/admin/inquiries', requireAdmin, (_req, res) => {
    res.json({ success: true, data: { items: state.inquiries, pagination: { page: 1, limit: 30, total: state.inquiries.length, totalPages: 1 } } });
});

app.put('/api/admin/inquiries/:id/status', requireAdmin, (req, res) => {
    const inq = state.inquiries.find((i) => i.id === Number(req.params.id));
    if (!inq) return res.status(404).json({ success: false, message: 'Inquiry not found' });
    inq.status = req.body.status;
    if (req.body.admin_notes !== undefined) inq.admin_notes = req.body.admin_notes;
    res.json({ success: true, data: inq });
});

app.put('/api/admin/settings/upi', requireAdmin, (req, res) => {
    state.upiSettings = {
        upiId: String(req.body.upi_id ?? '').trim(),
        businessName: String(req.body.upi_business_name ?? 'Hooks & Knots').trim() || 'Hooks & Knots',
        merchantCode: String(req.body.upi_merchant_code ?? '').trim(),
        qrImageUrl: String(req.body.upi_qr_image_url ?? '').trim(),
    };
    res.json({
        success: true,
        data: {
            upi_id: state.upiSettings.upiId,
            upi_business_name: state.upiSettings.businessName,
            upi_merchant_code: state.upiSettings.merchantCode,
            upi_qr_image_url: state.upiSettings.qrImageUrl,
            configured: isValidUpiId(state.upiSettings.upiId),
        },
    });
});

const port = Number(process.env.PORT || 5000);
app.listen(port, () => {
    console.log(`Mock API test server listening on http://localhost:${port}`);
});
