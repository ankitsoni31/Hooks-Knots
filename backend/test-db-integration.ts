import { pool } from './src/config/db.js';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import * as orderService from './src/services/orderService.js';
import * as paymentService from './src/services/paymentService.js';
import { runUpiMigration } from './src/migrate-upi.js';

async function runTest() {
    console.log('Starting UPI Manual Payment DB Integration Test...\n');
    let categoryId: number | undefined;
    let productId: number | undefined;
    let productImageId: number | undefined;
    let customerId: number | undefined;
    let addressId: number | undefined;
    let orderId: number | undefined;
    let paymentId: number | undefined;

    try {
        await runUpiMigration();
        const testId = Date.now();

        // 1. Create Category
        console.log('1. Creating TEST Category...');
        const [catResult] = await pool.query<ResultSetHeader>(
            `INSERT INTO categories (name, slug, description, status) VALUES (?, ?, 'Integration test category', 'active')`,
            [`TEST Category ${testId}`, `test-category-${testId}`]
        );
        categoryId = catResult.insertId;

        // 2. Create Product
        console.log('2. Creating TEST Product (stock=10, discount_price=800)...');
        const [prodResult] = await pool.query<ResultSetHeader>(
            `INSERT INTO products (category_id, name, slug, description, price, discount_price, stock, sku, status)
             VALUES (?, ?, ?, 'Integration test product', 1000.00, 800.00, 10, ?, 'active')`,
            [categoryId, `TEST Product ${testId}`, `test-product-${testId}`, `TEST-SKU-${testId}`]
        );
        productId = prodResult.insertId;

        // 3. Create Product Image
        const [imgResult] = await pool.query<ResultSetHeader>(
            `INSERT INTO product_images (product_id, file_path, alt_text, is_primary) VALUES (?, '/test-path.jpg', 'Test Image', 1)`,
            [productId]
        );
        productImageId = imgResult.insertId;

        // 4. Create Order via OrderService (must stay PENDING without stock deduction)
        const orderResult = await orderService.createOrder({
            customer: { first_name: 'Test', last_name: 'User', email: `test.user.${testId}@example.com`, phone: '9999999999' },
            address: { full_name: 'Test User', phone: '9999999999', address_line: '123 Test St', city: 'Test City', state: 'Test State', pincode: '123456', country: 'India' },
            items: [{ product_id: productId, quantity: 2 }],
        });
        orderId = orderResult.order_id;
        customerId = orderResult.customer_id;
        paymentId = orderResult.payment_id;

        const [addresses] = await pool.query<RowDataPacket[]>('SELECT id FROM addresses WHERE customer_id = ?', [customerId]);
        addressId = addresses[0].id;

        if (orderResult.total !== 1600) {
            throw new Error(`Server-side total mismatch! Expected 1600, got ${orderResult.total}`);
        }

        const [prodBeforeVerify] = await pool.query<RowDataPacket[]>('SELECT stock FROM products WHERE id = ?', [productId]);
        if (prodBeforeVerify[0].stock !== 10) {
            throw new Error(`Stock should NOT be deducted on order creation! Got ${prodBeforeVerify[0].stock}`);
        }
        console.log('Order created in PENDING state with server-calculated total and untouched stock.');

        // 5. Submit dummy PNG proof buffer
        const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
        const proofRes = await paymentService.submitUpiPaymentProof({
            orderId,
            customerId,
            upiTransactionId: `UTR${testId}`,
            fileBuffer: pngHeader,
            mime: 'image/png',
            ext: '.png',
        });
        if (proofRes.paymentStatus !== 'VERIFICATION_PENDING' || proofRes.orderStatus !== 'PENDING') {
            throw new Error('Unexpected status after proof submission');
        }
        console.log('Payment proof submitted -> VERIFICATION_PENDING, Order remains PENDING.');

        // 6. Verify payment as admin #1 and test idempotency
        const [admins] = await pool.query<RowDataPacket[]>('SELECT id FROM admins LIMIT 1');
        const adminId = admins[0]?.id;
        if (!adminId) throw new Error('No admin user found for verification test');

        const verify1 = await paymentService.verifyUpiPayment({ paymentId, adminId });
        if (verify1.alreadyVerified) throw new Error('Expected first verification to run cleanly');

        const verify2 = await paymentService.verifyUpiPayment({ paymentId, adminId });
        if (!verify2.alreadyVerified) throw new Error('Expected repeated verification to be idempotent');

        const [prodAfterVerify] = await pool.query<RowDataPacket[]>('SELECT stock FROM products WHERE id = ?', [productId]);
        if (prodAfterVerify[0].stock !== 8) {
            throw new Error(`Stock deduction failed! Expected 8, got ${prodAfterVerify[0].stock}`);
        }
        console.log('Stock deducted exactly once (10 -> 8) and repeated verification was idempotent.');

        console.log('\nALL UPI DB INTEGRATION TESTS PASSED!');
    } catch (error) {
        console.error('\nTEST FAILED:', error);
        process.exitCode = 1;
    } finally {
        console.log('\nCleaning up TEST records...');
        try {
            if (paymentId) await pool.query('DELETE FROM payments WHERE id = ?', [paymentId]);
            if (orderId) await pool.query('DELETE FROM order_items WHERE order_id = ?', [orderId]);
            if (orderId) await pool.query('DELETE FROM orders WHERE id = ?', [orderId]);
            if (addressId) await pool.query('DELETE FROM addresses WHERE id = ?', [addressId]);
            if (customerId) await pool.query('DELETE FROM customers WHERE id = ?', [customerId]);
            if (productImageId) await pool.query('DELETE FROM product_images WHERE id = ?', [productImageId]);
            if (productId) await pool.query('DELETE FROM products WHERE id = ?', [productId]);
            if (categoryId) await pool.query('DELETE FROM categories WHERE id = ?', [categoryId]);
            console.log('Cleanup successful.');
        } catch (cleanupErr) {
            console.error('Cleanup failed:', cleanupErr);
        }
        await pool.end();
    }
}

runTest();
