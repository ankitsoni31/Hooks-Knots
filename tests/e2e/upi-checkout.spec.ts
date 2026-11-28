import { test, expect } from '@playwright/test';

const API_BASE = 'http://localhost:5000/api';

// Minimal valid 1x1 PNG buffer
const VALID_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

test.describe.configure({ mode: 'serial' });

test.describe('Manual UPI QR Checkout & Admin Verification E2E', () => {
  test.beforeEach(async ({ request }) => {
    if (process.env.PW_MOCK_BACKEND === 'true') {
      await request.post(`${API_BASE}/__test/reset`);
    }
  });

  test('1. Complete Storefront UPI QR Checkout, Admin Verification, Single Stock Deduction & Emails', async ({ page, request }) => {
    // Customer signs in
    await page.goto('/login');
    await page.getByPlaceholder('you@example.com').fill('user@gmail.com');
    await page.getByPlaceholder('••••••••').fill('user123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL('http://localhost:5173/');

    // Add product from /shop and land on /checkout via Buy Now
    await page.goto('/shop');
    await expect(page.getByText('Crimson Rose Crochet Bouquet').first()).toBeVisible();
    await page.getByRole('button', { name: /buy now/i }).first().click();
    await page.waitForURL(/\/checkout/);

    // Verify Step C summary & apply coupon CROCHET20 (20% off 999 = 199.80 -> total 799.20)
    await page.getByPlaceholder(/discount coupon code/i).fill('CROCHET20');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByText(/Coupon applied successfully/i)).toBeVisible();

    // Fill Step A & B Customer and Delivery Info
    await page.locator('input[name="phone"]').fill('9876543210');
    await page.locator('input[name="delivery_phone"]').fill('9876543210');
    await page.locator('input[name="address_line"]').fill('42 Artisan Crochet Lane, Indiranagar');
    await page.locator('input[name="city"]').fill('Bengaluru');
    await page.locator('input[name="state"]').fill('Karnataka');
    await page.locator('input[name="pincode"]').fill('560038');

    await page.getByRole('button', { name: /continue to upi qr payment/i }).click();

    // Verify Step D UPI QR Code, Merchant UPI ID, Exact Server Amount, Order Number, and Mobile QR actions
    await expect(page.getByRole('heading', { name: /scan & pay via upi/i })).toBeVisible();
    await expect(page.locator('img[alt*="UPI QR Code"]')).toBeVisible();
    await expect(page.getByRole('link', { name: /open upi app/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /download \/ save qr/i })).toBeVisible();
    await expect(page.getByText('hooksandknots.test@okaxis')).toBeVisible();
    await expect(page.getByText('₹799.20').first()).toBeVisible();

    // Verify NO email was sent before proof upload
    const stateBeforeProof = await (await request.get(`${API_BASE}/__test/state`)).json();
    expect(stateBeforeProof.data.emails).toHaveLength(0);
    // Verify stock NOT deducted before verification (initial stock 8)
    expect(stateBeforeProof.data.products.find((p: any) => p.id === 1).stock).toBe(8);

    // Submit button must remain disabled while screenshot is missing
    const reviewBtn = page.getByRole('button', { name: /review order & payment proof/i });
    await expect(reviewBtn).toBeDisabled();

    // Upload valid PNG screenshot + optional UTR
    await page.locator('#payment-screenshot-input').setInputFiles({
      name: 'upi-success.png',
      mimeType: 'image/png',
      buffer: VALID_PNG_BUFFER,
    });
    await page.getByPlaceholder(/UTR number/i).fill('UTR432198765432');
    await expect(reviewBtn).toBeEnabled();
    await reviewBtn.click();

    // Step E Final Review & Submit
    await expect(page.getByRole('heading', { name: /final review & submit/i })).toBeVisible();
    await page.getByRole('button', { name: /submit order & payment proof/i }).click();

    // Confirmation page shows Pending Verification (never "Payment Successful")
    await page.waitForURL(/\/order-confirmation/);
    await expect(page.getByText('Order Submitted!')).toBeVisible();
    await expect(page.getByText(/awaiting verification/i).first()).toBeVisible();

    // Verify Email 1 ("Order Received") triggered and stock still untouched
    const stateAfterProof = await (await request.get(`${API_BASE}/__test/state`)).json();
    expect(stateAfterProof.data.emails).toHaveLength(1);
    expect(stateAfterProof.data.emails[0].subject).toContain('Your Hooks & Knots Order Has Been Received');
    expect(stateAfterProof.data.products.find((p: any) => p.id === 1).stock).toBe(8);

    // Admin logs in on 5174 and reviews payment
    await page.goto('http://localhost:5174/login');
    await page.locator('input[type="email"]').fill('admin@hooks-knots.com');
    await page.locator('input[type="password"]').fill('admin123');
    await page.getByRole('button', { name: /sign in|login/i }).click();
    await page.waitForURL(/.*dashboard.*/);

    await page.goto('http://localhost:5174/payments');
    await expect(page.getByText('UTR432198765432')).toBeVisible();
    await page.getByRole('button', { name: 'Review' }).first().click();

    // Verify screenshot preview & details appear inside modal
    await expect(page.locator('img[alt*="Payment proof"]')).toBeVisible();
    await page.getByRole('button', { name: /verify payment & confirm order/i }).click();

    // Confirmation dialog appears before verifying
    await expect(page.getByText(/confirm manual payment verification/i)).toBeVisible();
    await page.getByRole('button', { name: /confirm & verify payment/i }).click();

    await expect(page.getByText(/Payment verified & order/i)).toBeVisible();

    // Verify Email 2 ("Payment Confirmed") triggered and stock deducted ONCE (8 -> 7)
    const stateAfterVerify = await (await request.get(`${API_BASE}/__test/state`)).json();
    expect(stateAfterVerify.data.emails).toHaveLength(2);
    expect(stateAfterVerify.data.emails[1].subject).toContain('Payment Confirmed — Hooks & Knots Order');
    expect(stateAfterVerify.data.products.find((p: any) => p.id === 1).stock).toBe(7);
    expect(stateAfterVerify.data.orders[0].status).toBe('CONFIRMED');
  });

  test('2. API Security, Validation, Tampering, File Checks, Idempotency & Rejection Flow', async ({ request }) => {
    // Login Customer 1, Customer 2, and Admin
    const cust1Res = await request.post(`${API_BASE}/auth/user/login`, {
      data: { email: 'user@gmail.com', password: 'user123' },
    });
    const cust1Token = (await cust1Res.json()).data.token;

    const cust2Res = await request.post(`${API_BASE}/auth/user/login`, {
      data: { email: 'other@gmail.com', password: 'user123' },
    });
    const cust2Token = (await cust2Res.json()).data.token;

    const adminRes = await request.post(`${API_BASE}/auth/login`, {
      data: { email: 'admin@hooks-knots.com', password: 'admin123' },
    });
    const adminToken = (await adminRes.json()).data.token;

    // Invalid customer info rejected (400)
    const invalidCust = await request.post(`${API_BASE}/orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      data: {
        customer: { first_name: 'A', last_name: 'B', email: 'not-an-email', phone: '12' },
        address: { full_name: 'A', phone: '12', address_line: 'x', city: 'C', state: 'S', pincode: '1', country: 'India' },
        items: [{ product_id: 1, quantity: 1 }],
      },
    });
    expect(invalidCust.status()).toBe(400);

    // Invalid product and quantity rejected
    const badProd = await request.post(`${API_BASE}/orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      data: {
        customer: { first_name: 'Yash', last_name: 'U', email: 'user@gmail.com', phone: '9876543210' },
        address: { full_name: 'Yash U', phone: '9876543210', address_line: '123 Lane', city: 'Pune', state: 'MH', pincode: '411001', country: 'India' },
        items: [{ product_id: 99999, quantity: 1 }],
      },
    });
    expect(badProd.status()).toBe(404);

    const inactiveProd = await request.post(`${API_BASE}/orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      data: {
        customer: { first_name: 'Yash', last_name: 'U', email: 'user@gmail.com', phone: '9876543210' },
        address: { full_name: 'Yash U', phone: '9876543210', address_line: '123 Lane', city: 'Pune', state: 'MH', pincode: '411001', country: 'India' },
        items: [{ product_id: 3, quantity: 1 }],
      },
    });
    expect(inactiveProd.status()).toBe(400);

    const badQty = await request.post(`${API_BASE}/orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      data: {
        customer: { first_name: 'Yash', last_name: 'U', email: 'user@gmail.com', phone: '9876543210' },
        address: { full_name: 'Yash U', phone: '9876543210', address_line: '123 Lane', city: 'Pune', state: 'MH', pincode: '411001', country: 'India' },
        items: [{ product_id: 1, quantity: 0 }],
      },
    });
    expect(badQty.status()).toBe(400);

    // Server-side amount calculation & idempotent order creation (ignores fake frontend total)
    const idempKey = 'test_idemp_key_12345';
    const orderPayload = {
      idempotency_key: idempKey,
      total: 1, // attempted client tamper must be ignored
      customer: { first_name: 'Yash', last_name: 'U', email: 'user@gmail.com', phone: '9876543210' },
      address: { full_name: 'Yash U', phone: '9876543210', address_line: '123 Lane', city: 'Pune', state: 'MH', pincode: '411001', country: 'India' },
      items: [{ product_id: 2, quantity: 2 }], // 2 * 750 = 1500
      coupon_code: 'FLAT100', // -100 => 1400
    };
    const createOrder1 = await request.post(`${API_BASE}/orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      data: orderPayload,
    });
    expect(createOrder1.status()).toBe(201);
    const createdData = (await createOrder1.json()).data;
    expect(createdData.total).toBe(1400);

    // Duplicate order request with same idempotency_key returns existing order without duplicating
    const createOrder2 = await request.post(`${API_BASE}/orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      data: orderPayload,
    });
    expect((await createOrder2.json()).data.orderId).toBe(createdData.orderId);

    // Missing payment screenshot rejected
    const missingProof = await request.post(`${API_BASE}/payments/upi/submit`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      multipart: { order_id: String(createdData.orderId) },
    });
    expect(missingProof.status()).toBe(400);

    // Disguised executable / invalid screenshot format rejected via magic-byte inspection
    const fakePng = await request.post(`${API_BASE}/payments/upi/submit`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      multipart: {
        order_id: String(createdData.orderId),
        screenshot: {
          name: 'malware.png',
          mimeType: 'image/png',
          buffer: Buffer.from('MZ\x90\x00not-really-an-image-executable'),
        },
      },
    });
    expect(fakePng.status()).toBe(400);

    // Oversized screenshot (>5MB) rejected
    const oversizedBuf = Buffer.concat([VALID_PNG_BUFFER, Buffer.alloc(5 * 1024 * 1024 + 64)]);
    const oversizedRes = await request.post(`${API_BASE}/payments/upi/submit`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      multipart: {
        order_id: String(createdData.orderId),
        screenshot: {
          name: 'huge.png',
          mimeType: 'image/png',
          buffer: oversizedBuf,
        },
      },
    });
    expect(oversizedRes.status()).toBe(400);

    // IDOR: Customer 2 cannot submit proof for Customer 1's order
    const idorSubmit = await request.post(`${API_BASE}/payments/upi/submit`, {
      headers: { Authorization: `Bearer ${cust2Token}` },
      multipart: {
        order_id: String(createdData.orderId),
        screenshot: { name: 'proof.png', mimeType: 'image/png', buffer: VALID_PNG_BUFFER },
      },
    });
    expect(idorSubmit.status()).toBe(403);

    // Valid proof submission succeeds
    const validSubmit = await request.post(`${API_BASE}/payments/upi/submit`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      multipart: {
        order_id: String(createdData.orderId),
        upi_transaction_id: 'UTR999888777',
        screenshot: { name: 'proof.png', mimeType: 'image/png', buffer: VALID_PNG_BUFFER },
      },
    });
    expect(validSubmit.status()).toBe(200);

    // Duplicate submission while VERIFICATION_PENDING blocked (409)
    const dupSubmit = await request.post(`${API_BASE}/payments/upi/submit`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      multipart: {
        order_id: String(createdData.orderId),
        screenshot: { name: 'proof.png', mimeType: 'image/png', buffer: VALID_PNG_BUFFER },
      },
    });
    expect(dupSubmit.status()).toBe(409);

    // Unauthorized verification attempt (no auth -> 401; customer JWT -> 403)
    const unauthVerify = await request.post(`${API_BASE}/admin/payments/${createdData.paymentId}/verify`);
    expect(unauthVerify.status()).toBe(401);

    const custVerify = await request.post(`${API_BASE}/admin/payments/${createdData.paymentId}/verify`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
    });
    expect(custVerify.status()).toBe(403);

    const custProofRead = await request.get(`${API_BASE}/admin/payments/${createdData.paymentId}/proof`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
    });
    expect(custProofRead.status()).toBe(403);

    // Cannot manually force PENDING -> CONFIRMED without payment verification
    const forceConfirm = await request.put(`${API_BASE}/admin/orders/${createdData.orderId}/status`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { status: 'CONFIRMED' },
    });
    expect(forceConfirm.status()).toBe(400);

    // Admin rejects payment -> REJECTED, order remains PENDING, stock untouched, rejection email triggered
    const rejectRes = await request.post(`${API_BASE}/admin/payments/${createdData.paymentId}/reject`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { rejection_reason: 'Amount does not match bank statement' },
    });
    expect(rejectRes.status()).toBe(200);

    const afterReject = await (await request.get(`${API_BASE}/__test/state`)).json();
    expect(afterReject.data.products.find((p: any) => p.id === 2).stock).toBe(5);
    expect(afterReject.data.orders.find((o: any) => o.id === createdData.orderId).status).toBe('PENDING');
    expect(afterReject.data.emails.some((e: any) => e.type === 'PAYMENT_REJECTED')).toBe(true);

    // Customer resubmits after rejection -> allowed
    const resubmitRes = await request.post(`${API_BASE}/payments/upi/submit`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      multipart: {
        order_id: String(createdData.orderId),
        upi_transaction_id: 'UTR111222333',
        screenshot: { name: 'proof2.png', mimeType: 'image/png', buffer: VALID_PNG_BUFFER },
      },
    });
    expect(resubmitRes.status()).toBe(200);

    // Admin verifies payment -> stock deducted once (5 -> 3)
    const verify1 = await request.post(`${API_BASE}/admin/payments/${createdData.paymentId}/verify`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(verify1.status()).toBe(200);
    expect((await verify1.json()).data.alreadyVerified).toBe(false);

    // Repeated verification request is idempotent -> stock STILL 3
    const verify2 = await request.post(`${API_BASE}/admin/payments/${createdData.paymentId}/verify`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(verify2.status()).toBe(200);
    expect((await verify2.json()).data.alreadyVerified).toBe(true);

    const afterVerify = await (await request.get(`${API_BASE}/__test/state`)).json();
    expect(afterVerify.data.products.find((p: any) => p.id === 2).stock).toBe(3);

    // Order status transitions: CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED
    for (const nextStatus of ['PROCESSING', 'SHIPPED', 'DELIVERED']) {
      const tr = await request.put(`${API_BASE}/admin/orders/${createdData.orderId}/status`, {
        headers: { Authorization: `Bearer ${adminToken}` },
        data: { status: nextStatus },
      });
      expect(tr.status()).toBe(200);
    }
  });

  test('3. Mobile Responsive Checkout (375x812)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    await page.goto('/login');
    await page.getByPlaceholder('you@example.com').fill('user@gmail.com');
    await page.getByPlaceholder('••••••••').fill('user123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL('http://localhost:5173/');

    await page.goto('/shop');
    const addToCartBtn = page.getByRole('button', { name: /add to cart/i }).first();
    const buyNowBtn = page.getByRole('button', { name: /buy now/i }).first();
    await expect(addToCartBtn).toBeVisible();
    await expect(buyNowBtn).toBeVisible();
    await buyNowBtn.click();
    await page.waitForURL(/\/checkout/);

    await page.locator('input[name="phone"]').fill('9876543210');
    await page.locator('input[name="delivery_phone"]').fill('9876543210');
    await page.locator('input[name="address_line"]').fill('10 Mobile Street');
    await page.locator('input[name="city"]').fill('Mumbai');
    await page.locator('input[name="state"]').fill('Maharashtra');
    await page.locator('input[name="pincode"]').fill('400001');
    await page.getByRole('button', { name: /continue to upi qr payment/i }).click();

    const qrImg = page.locator('img[alt*="UPI QR Code"]');
    await expect(qrImg).toBeVisible();
    const box = await qrImg.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(200);
    await expect(page.getByRole('link', { name: /open upi app/i })).toBeVisible();

    // Ensure no horizontal page overflow on mobile
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(hasOverflow).toBe(false);
  });

  test('4. Checkout UI File Validation, Admin UI Rejection & Customer Profile Resubmission', async ({ page }) => {
    // Customer signs in and creates an order
    await page.goto('/login');
    await page.getByPlaceholder('you@example.com').fill('user@gmail.com');
    await page.getByPlaceholder('••••••••').fill('user123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL('http://localhost:5173/');

    await page.goto('/shop');
    const addToCartBtn = page.getByRole('button', { name: /add to cart/i }).first();
    const buyNowBtn = page.getByRole('button', { name: /buy now/i }).first();
    await expect(addToCartBtn).toBeVisible();
    await expect(buyNowBtn).toBeVisible();
    await buyNowBtn.click();
    await page.waitForURL(/\/checkout/);

    await page.locator('input[name="phone"]').fill('9876543210');
    await page.locator('input[name="delivery_phone"]').fill('9876543210');
    await page.locator('input[name="address_line"]').fill('88 Crochet Way');
    await page.locator('input[name="city"]').fill('Jaipur');
    await page.locator('input[name="state"]').fill('Rajasthan');
    await page.locator('input[name="pincode"]').fill('302001');
    await page.getByRole('button', { name: /continue to upi qr payment/i }).click();

    // UI rejects non-image text file
    await page.locator('#payment-screenshot-input').setInputFiles({
      name: 'receipt.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not an image'),
    });
    await expect(page.getByText(/Invalid file format/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /review order & payment proof/i })).toBeDisabled();

    // UI rejects >5MB PNG
    await page.locator('#payment-screenshot-input').setInputFiles({
      name: 'too-big.png',
      mimeType: 'image/png',
      buffer: Buffer.concat([VALID_PNG_BUFFER, Buffer.alloc(5 * 1024 * 1024 + 100)]),
    });
    await expect(page.getByText(/Maximum allowed size is 5 MB/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /review order & payment proof/i })).toBeDisabled();

    // Upload valid screenshot and submit
    await page.locator('#payment-screenshot-input').setInputFiles({
      name: 'valid.png',
      mimeType: 'image/png',
      buffer: VALID_PNG_BUFFER,
    });
    await page.getByRole('button', { name: /review order & payment proof/i }).click();
    await page.getByRole('button', { name: /submit order & payment proof/i }).click();
    await page.waitForURL(/\/order-confirmation/);

    // Admin logs in and rejects payment with a reason
    await page.goto('http://localhost:5174/login');
    await page.locator('input[type="email"]').fill('admin@hooks-knots.com');
    await page.locator('input[type="password"]').fill('admin123');
    await page.getByRole('button', { name: /sign in|login/i }).click();
    await page.waitForURL(/.*dashboard.*/);

    await page.goto('http://localhost:5174/payments');
    await page.getByRole('button', { name: 'Review' }).first().click();
    await page.getByRole('button', { name: /reject payment/i }).click();
    await page.getByPlaceholder(/Screenshot amount does not match/i).fill('UTR number cropped out of screenshot');
    await page.getByRole('button', { name: /confirm rejection/i }).click();
    await expect(page.getByText(/Payment rejected for order/i)).toBeVisible();

    // Customer checks Profile -> My Orders -> sees rejection reason and resubmits proof
    await page.goto('/profile');
    await expect(page.getByText('Payment Rejected')).toBeVisible();
    await expect(page.getByText('UTR number cropped out of screenshot')).toBeVisible();
    await page.getByRole('button', { name: /resubmit payment proof/i }).click();
    await page.waitForURL(/\/checkout\?resubmit=/);
    await expect(page.getByText('Previous Payment Proof Rejected')).toBeVisible();
  });
});
