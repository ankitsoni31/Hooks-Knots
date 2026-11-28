import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

async function runTests() {
    console.log('--- STARTING API TESTS ---');
    const client = axios.create({ baseURL: API_URL, validateStatus: () => true });

    const check = (condition: boolean, msg: string, res?: any) => {
        if (!condition) {
            console.error('FAIL:', msg);
            if (res) console.error('Response Data:', JSON.stringify(res.data, null, 2));
            process.exit(1);
        }
    };

    // Admin Login
    let res = await client.post('/auth/login', { email: 'admin@hooks-knots.com', password: 'admin123' });
    check(res.status === 200, `Expected 200, got ${res.status}`, res);
    const adminToken = res.data.data?.token;
    const authClient = axios.create({
        baseURL: API_URL,
        headers: { Authorization: `Bearer ${adminToken}` },
        validateStatus: () => true,
    });

    // Categories
    console.log('Testing Categories...');
    const rand = Math.random().toString(36).substring(7);
    res = await authClient.post('/admin/categories', { name: 'Test Category ' + rand, description: 'Desc' });
    check(res.status === 201, `Expected 201 for category creation, got ${res.status}`, res);
    const catId = res.data.data?.category?.id || res.data.data?.id || 1;

    // Products
    console.log('Testing Products...');
    res = await authClient.post('/admin/products', {
        category_id: catId,
        name: 'Test Product ' + rand,
        description: 'Product Desc',
        price: 99.99,
        stock: 10,
        sku: 'TEST-SKU-' + rand,
    });
    check(res.status === 201, `Expected 201 for product creation, got ${res.status}`, res);
    const prodId = res.data.data?.product?.id || res.data.data?.id || 1;

    // Order creation + UPI payment submission + verification
    console.log('Testing Manual UPI Order + Proof Submission + Verification...');
    res = await client.post('/orders', {
        customer: {
            email: `customer_${rand}@test.com`,
            first_name: 'John',
            last_name: 'Doe',
            phone: '9876543210',
        },
        address: {
            full_name: 'John Doe',
            phone: '9876543210',
            address_line: '123 Test St',
            city: 'Testville',
            state: 'TS',
            pincode: '123456',
            country: 'India',
        },
        items: [{ product_id: prodId, quantity: 2 }],
    });
    check(res.status === 201, `Expected 201 for order creation, got ${res.status}`, res);
    const { orderId, paymentId, orderAccessToken } = res.data.data;

    // Upload fake PNG screenshot
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const form = new FormData();
    form.append('order_id', String(orderId));
    form.append('upi_transaction_id', `UTR${rand}`);
    form.append('screenshot', new Blob([pngBytes], { type: 'image/png' }), 'proof.png');

    const submitRes = await fetch(`${API_URL}/payments/upi/submit`, {
        method: 'POST',
        headers: { 'x-order-access-token': orderAccessToken },
        body: form,
    });
    check(submitRes.status === 200, `Expected 200 for proof submission, got ${submitRes.status}`);

    // Admin Verify Payment
    res = await authClient.post(`/admin/payments/${paymentId}/verify`);
    check(res.status === 200, `Expected 200 for payment verification, got ${res.status}`, res);

    console.log('API Tests passed!');
}

runTests().catch(console.error);
