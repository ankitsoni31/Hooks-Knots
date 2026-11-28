import { describe, it, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-unit-tests';
process.env.PAYMENT_PROOF_STORAGE_PROVIDER = 'mock';
process.env.EMAIL_MOCK_MODE = 'true';
process.env.UPI_ID = 'teststore@okaxis';
process.env.UPI_BUSINESS_NAME = 'Hooks & Knots Test';

const { detectValidatedImageFormat } = await import('../dist/middleware/upload.middleware.js');
const { savePaymentProof, readPaymentProof, deletePaymentProof } = await import('../dist/services/storageService.js');
const { buildUpiPaymentPayload, isValidUpiId } = await import('../dist/services/upiService.js');
const { signJwt, verifyJwt, signOrderAccessToken, verifyOrderAccessToken } = await import('../dist/utils/jwt.js');
const {
    generateOrderSubmittedEmailHtml,
    generatePaymentVerifiedEmailHtml,
    generatePaymentRejectedEmailHtml,
    generateOwnerPaymentSubmittedEmailHtml,
    generateBackInStockEmailHtml,
    generateBulkInquiryOwnerEmailHtml,
} = await import('../dist/utils/emailTemplates.js');
const { sendOwnerPaymentProofAlert } = await import('../dist/services/emailService.js');
const { pool } = await import('../dist/config/db.js');
const paymentService = await import('../dist/services/paymentService.js');

const VALID_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const VALID_WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0x00, 0x00, 0x00]), Buffer.from('WEBP')]);

describe('Upload magic-byte validation & proof storage', () => {
    it('accepts genuine PNG, JPEG, and WEBP buffers', () => {
        assert.deepEqual(detectValidatedImageFormat(VALID_PNG, 'image/png'), { mime: 'image/png', ext: '.png' });
        assert.deepEqual(detectValidatedImageFormat(VALID_JPEG, 'image/jpeg'), { mime: 'image/jpeg', ext: '.jpg' });
        assert.deepEqual(detectValidatedImageFormat(VALID_JPEG, 'image/jpg'), { mime: 'image/jpeg', ext: '.jpg' });
        assert.deepEqual(detectValidatedImageFormat(VALID_WEBP, 'image/webp'), { mime: 'image/webp', ext: '.webp' });
    });

    it('rejects disguised executables, HTML scripts, and mismatched MIME claims', () => {
        const exeBytes = Buffer.from('MZ\x90\x00\x03\x00\x00\x00executablepayload');
        const htmlBytes = Buffer.from('<html><script>alert(1)</script></html>');
        assert.equal(detectValidatedImageFormat(exeBytes, 'image/png'), null);
        assert.equal(detectValidatedImageFormat(htmlBytes, 'image/jpeg'), null);
        assert.equal(detectValidatedImageFormat(VALID_PNG, 'image/jpeg'), null);
    });

    it('saves, reads, blocks path traversal, and deletes proofs via storageService', async () => {
        const stored = await savePaymentProof({
            buffer: VALID_PNG,
            mime: 'image/png',
            ext: '.png',
            paymentId: 42,
        });
        assert.match(stored.storageRef, /^mock:[a-f0-9-]{36}\.png$/);
        const loaded = await readPaymentProof(stored.storageRef);
        assert.ok(loaded);
        assert.equal(loaded.mime, 'image/png');
        assert.deepEqual(loaded.buffer, VALID_PNG);

        // Path traversal attempt must fail cleanly
        await assert.rejects(
            () => readPaymentProof('local:../../.env'),
            /INVALID_STORAGE_REFERENCE|PATH_TRAVERSAL_BLOCKED/
        );

        await deletePaymentProof(stored.storageRef);
        assert.equal(await readPaymentProof(stored.storageRef), null);
    });
});

describe('UPI configuration, QR generation & JWT isolation', () => {
    it('validates UPI VPAs and rejects placeholders', () => {
        assert.equal(isValidUpiId('merchant@okaxis'), true);
        assert.equal(isValidUpiId('your_upi_id@bank'), false);
        assert.equal(isValidUpiId('invalid-upi'), false);
    });

    it('generates dynamic amount-specific UPI QR data URL without touching DB when store_settings missing', async () => {
        const queryMock = mock.method(pool, 'query', async () => [[]]);
        try {
            const payload = await buildUpiPaymentPayload({ amount: 1499.5, orderNumber: 'HK-20261128-1001' });
            assert.equal(payload.configured, true);
            assert.equal(payload.upiId, 'teststore@okaxis');
            assert.equal(payload.amount, 1499.5);
            assert.ok(payload.upiUri?.includes('pa=teststore%40okaxis'));
            assert.ok(payload.upiUri?.includes('am=1499.50'));
            assert.ok(payload.qrDataUrl?.startsWith('data:image/png;base64,'));
        } finally {
            queryMock.mock.restore();
        }
    });

    it('separates customer, admin, and order access tokens cleanly', () => {
        const customerToken = signJwt({ id: 5, email: 'cust@test.com', tokenType: 'customer' });
        const adminToken = signJwt({ id: 1, email: 'admin@test.com', tokenType: 'admin', role: 'admin' });
        const orderToken = signOrderAccessToken({ orderId: 10, orderNumber: 'HK-10', customerId: 5 });

        assert.equal(verifyJwt(customerToken).tokenType, 'customer');
        assert.equal(verifyJwt(adminToken).tokenType, 'admin');
        assert.equal(verifyOrderAccessToken(customerToken), null);
        const decodedOrder = verifyOrderAccessToken(orderToken);
        assert.equal(decodedOrder?.purpose, 'order_payment_proof');
        assert.equal(decodedOrder?.orderId, 10);
        assert.equal(decodedOrder?.orderNumber, 'HK-10');
        assert.equal(decodedOrder?.customerId, 5);
    });
});

describe('Email templates HTML escaping & required messaging', () => {
    it('renders order submitted, verified, and rejected HTML safely without XSS', () => {
        const order = {
            order_number: 'HK-20261128-9999',
            first_name: '<script>alert(1)</script>',
            subtotal: 1000,
            discount: 100,
            shipping: 0,
            total: 900,
            shipping_name: 'Asha',
            shipping_phone: '9876543210',
            shipping_address: '12 Craft Lane',
            shipping_city: 'Pune',
            shipping_state: 'MH',
            shipping_pincode: '411001',
            shipping_country: 'India',
            items: [{ product_name: 'Crochet Rose Bouquet', quantity: 2, total_price: 1000 }],
        };

        const submittedHtml = generateOrderSubmittedEmailHtml(order, { upi_transaction_id: 'UTR123456' });
        assert.ok(!submittedHtml.includes('<script>'));
        assert.ok(submittedHtml.includes('Awaiting verification'));
        assert.ok(submittedHtml.includes('HK-20261128-9999'));

        const verifiedHtml = generatePaymentVerifiedEmailHtml(order, { amount: 900, upi_transaction_id: 'UTR123456' });
        assert.ok(verifiedHtml.includes('CONFIRMED'));
        assert.ok(verifiedHtml.includes('900.00'));

        const rejectedHtml = generatePaymentRejectedEmailHtml(order, 'Amount mismatch <img onerror=x>');
        assert.ok(!rejectedHtml.includes('<img onerror=x>'));
        assert.ok(rejectedHtml.includes('Resubmit Payment Proof'));

        const ownerHtml = generateOwnerPaymentSubmittedEmailHtml(
            order,
            { amount: 900, upi_transaction_id: 'UTR99998888' },
            'https://admin.hooks-knots.example'
        );
        assert.ok(!ownerHtml.includes('<script>'));
        assert.ok(ownerHtml.includes('New Payment Proof Uploaded'));
        assert.ok(ownerHtml.includes('UTR99998888'));
        assert.ok(ownerHtml.includes('https://admin.hooks-knots.example/payments'));

        const restockHtml = generateBackInStockEmailHtml(
            { name: 'Pastel Bouquet', slug: 'pastel-bouquet', price: 1299 },
            'Asha <script>'
        );
        assert.ok(!restockHtml.includes('<script>'));
        assert.ok(restockHtml.includes('/product/pastel-bouquet'));

        const bulkHtml = generateBulkInquiryOwnerEmailHtml({
            name: 'Wedding Planner',
            email: 'plan@example.com',
            phone: '9988776655',
            occasion: 'Haldi Favours',
            estimated_quantity: 50,
            notes: 'Need yellow sunflowers',
        });
        assert.ok(bulkHtml.includes('Haldi Favours'));
        assert.ok(bulkHtml.includes('Need yellow sunflowers'));
    });

    it('sends instant owner email alert without failing on broken webhook URLs', async () => {
        const res = await sendOwnerPaymentProofAlert(
            {
                order_number: 'HK-OWNER-1',
                first_name: 'Neha',
                last_name: 'Rao',
                email: 'neha@example.com',
                total: 1499,
            },
            { amount: 1499, upi_transaction_id: 'UTR555111' },
            {
                email: 'owner@hooks-knots.example',
                webhookUrl: 'http://127.0.0.1:1/nonexistent-webhook',
            }
        );
        assert.equal(res.emailDelivered, true);
        assert.equal(res.webhookDelivered, false);
    });
});

describe('Transactional payment verification, idempotency, overselling & rejection', () => {
    let connMock;
    let getConnectionMock;
    let poolQueryMock;

    beforeEach(() => {
        connMock = {
            beginTransaction: mock.fn(async () => {}),
            commit: mock.fn(async () => {}),
            rollback: mock.fn(async () => {}),
            release: mock.fn(() => {}),
            query: mock.fn(async () => [[]]),
        };
        getConnectionMock = mock.method(pool, 'getConnection', async () => connMock);
        poolQueryMock = mock.method(pool, 'query', async () => [[]]);
    });

    afterEach(() => {
        getConnectionMock.mock.restore();
        poolQueryMock.mock.restore();
    });

    it('deducts stock exactly once on verification and returns idempotently when repeated', async () => {
        let stock = 5;
        let orderStatus = 'PENDING';
        let stockDeducted = false;
        let paymentStatus = 'VERIFICATION_PENDING';

        connMock.query = mock.fn(async (sql, params) => {
            if (sql.includes('FROM payments WHERE id = ? FOR UPDATE')) {
                return [[{ id: 10, order_id: 20, payment_method: 'UPI_MANUAL', payment_status: paymentStatus, amount: 800 }]];
            }
            if (sql.includes('FROM orders WHERE id = ? FOR UPDATE')) {
                return [[{ id: 20, order_number: 'HK-20', status: orderStatus, stock_deducted: stockDeducted }]];
            }
            if (sql.includes('FROM order_items')) {
                return [[{ product_id: 7, product_name: 'Crochet Tulip', quantity: 2 }]];
            }
            if (sql.includes('FROM products WHERE id IN')) {
                return [[{ id: 7, name: 'Crochet Tulip', stock }]];
            }
            if (sql.startsWith('UPDATE products SET stock = stock - ?')) {
                const qty = params[0];
                if (stock >= qty) {
                    stock -= qty;
                    return [{ affectedRows: 1 }];
                }
                return [{ affectedRows: 0 }];
            }
            if (sql.startsWith("UPDATE orders SET status = 'CONFIRMED'")) {
                orderStatus = 'CONFIRMED';
                stockDeducted = true;
                return [{ affectedRows: 1 }];
            }
            if (sql.startsWith('UPDATE payments SET') && sql.includes("payment_status = 'VERIFIED'")) {
                paymentStatus = 'VERIFIED';
                return [{ affectedRows: 1 }];
            }
            return [{ affectedRows: 1 }];
        });

        poolQueryMock.mock.mockImplementation(async (sql) => {
            if (sql.includes('FROM orders o')) {
                return [[{ id: 20, order_number: 'HK-20', first_name: 'Yash', email: 'y@test.com', subtotal: 800, discount: 0, shipping: 0, total: 800 }]];
            }
            if (sql.includes('FROM order_items')) {
                return [[{ product_name: 'Crochet Tulip', quantity: 2, total_price: 800 }]];
            }
            if (sql.includes('FROM payments p')) {
                return [[{ id: 10, order_id: 20, customer_id: 1, order_number: 'HK-20', first_name: 'Yash', last_name: 'U', email: 'y@test.com', payment_method: 'UPI_MANUAL', amount: 800, currency: 'INR', payment_status: paymentStatus, created_at: new Date() }]];
            }
            return [[]];
        });

        const first = await paymentService.verifyUpiPayment({ paymentId: 10, adminId: 1 });
        assert.equal(first.alreadyVerified, false);
        assert.equal(stock, 3);
        assert.equal(orderStatus, 'CONFIRMED');
        assert.equal(paymentStatus, 'VERIFIED');

        // Repeated verification must NOT deduct stock again
        const second = await paymentService.verifyUpiPayment({ paymentId: 10, adminId: 1 });
        assert.equal(second.alreadyVerified, true);
        assert.equal(stock, 3);
    });

    it('rolls back verification when product stock is insufficient to prevent overselling', async () => {
        connMock.query = mock.fn(async (sql) => {
            if (sql.includes('FROM payments WHERE id = ? FOR UPDATE')) {
                return [[{ id: 11, order_id: 21, payment_method: 'UPI_MANUAL', payment_status: 'VERIFICATION_PENDING', amount: 800 }]];
            }
            if (sql.includes('FROM orders WHERE id = ? FOR UPDATE')) {
                return [[{ id: 21, order_number: 'HK-21', status: 'PENDING', stock_deducted: false }]];
            }
            if (sql.includes('FROM order_items')) {
                return [[{ product_id: 7, product_name: 'Crochet Tulip', quantity: 4 }]];
            }
            if (sql.includes('FROM products WHERE id IN')) {
                return [[{ id: 7, name: 'Crochet Tulip', stock: 1 }]];
            }
            return [[]];
        });

        await assert.rejects(
            () => paymentService.verifyUpiPayment({ paymentId: 11, adminId: 1 }),
            /INSUFFICIENT_STOCK:Crochet Tulip/
        );
        assert.equal(connMock.rollback.mock.callCount(), 1);
        assert.equal(connMock.commit.mock.callCount(), 0);
    });

    it('rejects payment without confirming order or deducting stock', async () => {
        let paymentStatus = 'VERIFICATION_PENDING';
        let rejectionReason = '';

        connMock.query = mock.fn(async (sql, params) => {
            if (sql.includes('FROM payments WHERE id = ? FOR UPDATE')) {
                return [[{ id: 12, order_id: 22, payment_method: 'UPI_MANUAL', payment_status: paymentStatus, amount: 500 }]];
            }
            if (sql.includes('FROM orders WHERE id = ? FOR UPDATE')) {
                return [[{ id: 22, order_number: 'HK-22', status: 'PENDING', stock_deducted: false }]];
            }
            if (sql.includes("payment_status = 'REJECTED'")) {
                paymentStatus = 'REJECTED';
                rejectionReason = params[1];
                return [{ affectedRows: 1 }];
            }
            return [{ affectedRows: 1 }];
        });

        poolQueryMock.mock.mockImplementation(async (sql) => {
            if (sql.includes('FROM orders o')) {
                return [[{ id: 22, order_number: 'HK-22', first_name: 'Yash', email: 'y@test.com', subtotal: 500, discount: 0, shipping: 0, total: 500 }]];
            }
            if (sql.includes('FROM order_items')) {
                return [[{ product_name: 'Keychain', quantity: 1, total_price: 500 }]];
            }
            return [[]];
        });

        const res = await paymentService.rejectUpiPayment({
            paymentId: 12,
            adminId: 1,
            reason: 'Incorrect transfer amount',
        });
        assert.equal(res.orderNumber, 'HK-22');
        assert.equal(paymentStatus, 'REJECTED');
        assert.equal(rejectionReason, 'Incorrect transfer amount');
        assert.equal(res.emailDelivery.delivered, true);
    });
});
