import { test, expect } from '@playwright/test';
import QRCode from 'qrcode';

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
    await page.locator('input[name="email"]').fill('user@gmail.com');
    await page.locator('input[name="password"]').fill('user123');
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

    // Verify Step D Desktop UPI QR Workflow: Dynamic QR, Merchant UPI ID, Exact Server Amount, NO unusable primary mobile redirect
    await expect(page.getByRole('heading', { name: /scan & pay via upi/i })).toBeVisible();
    await expect(page.locator('img[alt*="UPI QR Code"]')).toBeVisible();
    await expect(page.getByRole('link', { name: /pay by any upi app/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /download \/ save qr/i })).toBeVisible();
    await expect(page.getByText('hooksandknots.test@okaxis')).toBeVisible();
    await expect(page.getByText('₹799.20').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy' }).first()).toBeVisible();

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
    await expect(page.getByText('UTR432198765432', { exact: true })).toBeVisible();
    await expect(page.locator('table').getByText('UPI QR', { exact: true }).first()).toBeVisible();
    await page.locator('table').getByRole('button', { name: 'Review' }).first().click();

    // Verify screenshot preview & initiation details appear inside modal
    await expect(page.getByText(/Initiation Method:/i)).toBeVisible();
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

    // Verified/Delivered order no longer generates UPI QR/Intent
    const getCompletedOrder = await request.get(`${API_BASE}/orders/${createdData.orderId}`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
    });
    expect((await getCompletedOrder.json()).data.upi).toBeNull();

    // Create another order to test UPI Intent initiation, UTR replay, and order expiry
    const secondOrderRes = await request.post(`${API_BASE}/orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      data: {
        customer: { first_name: 'Yash', last_name: 'U', email: 'user@gmail.com', phone: '9876543210' },
        address: { full_name: 'Yash U', phone: '9876543210', address_line: '123 Lane', city: 'Pune', state: 'MH', pincode: '411001', country: 'India' },
        items: [{ product_id: 2, quantity: 1 }],
      },
    });
    expect(secondOrderRes.status()).toBe(201);
    const secondOrder = (await secondOrderRes.json()).data;
    expect(secondOrder.upi.upiUri).toContain('am=750.00');
    expect(secondOrder.upi.upiUri).toContain(`tr=${secondOrder.paymentReference}`);

    // IDOR blocked on /upi/initiate
    const idorInit = await request.post(`${API_BASE}/payments/upi/initiate`, {
      headers: { Authorization: `Bearer ${cust2Token}` },
      data: { order_id: secondOrder.orderId, initiation_method: 'UPI_INTENT', initiation_app: 'generic' },
    });
    expect(idorInit.status()).toBe(403);

    // Valid UPI Intent initiation keeps status PENDING (never auto-verifies)
    const validInit = await request.post(`${API_BASE}/payments/upi/initiate`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      data: { order_id: secondOrder.orderId, initiation_method: 'UPI_INTENT', initiation_app: 'generic' },
    });
    expect(validInit.status()).toBe(200);
    const initJson = (await validInit.json()).data;
    expect(initJson.paymentStatus).toBe('PENDING');
    expect(initJson.orderStatus).toBe('PENDING');
    expect(initJson.paymentReference).toBe(secondOrder.paymentReference);

    // UTR replay from already-verified order blocked (409)
    const replayUtr = await request.post(`${API_BASE}/payments/upi/submit`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
      multipart: {
        order_id: String(secondOrder.orderId),
        upi_transaction_id: 'UTR111222333',
        screenshot: { name: 'proof.png', mimeType: 'image/png', buffer: VALID_PNG_BUFFER },
      },
    });
    expect(replayUtr.status()).toBe(409);

    // Expired order rejects payment initiation (410) and returns upi: null
    if (process.env.PW_MOCK_BACKEND === 'true') {
      await request.post(`${API_BASE}/__test/expire-order/${secondOrder.orderId}`);
      const expiredInit = await request.post(`${API_BASE}/payments/upi/initiate`, {
        headers: { Authorization: `Bearer ${cust1Token}` },
        data: { order_id: secondOrder.orderId, initiation_method: 'UPI_INTENT' },
      });
      expect(expiredInit.status()).toBe(410);
      const expiredGet = await request.get(`${API_BASE}/orders/${secondOrder.orderId}`, {
        headers: { Authorization: `Bearer ${cust1Token}` },
      });
      expect((await expiredGet.json()).data.upi).toBeNull();
    }
  });

  test('3. Android Mobile UPI Intent, Missing-App Fallback, Return Prompt & Admin Method Display (375x812)', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
      isMobile: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    });
    const page = await context.newPage();

    await page.goto('http://localhost:5173/login');
    await page.locator('input[name="email"]').fill('user@gmail.com');
    await page.locator('input[name="password"]').fill('user123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL('http://localhost:5173/');

    await page.goto('http://localhost:5173/shop');
    const buyNowBtn = page.getByRole('button', { name: /buy now/i }).first();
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

    // Primary Android CTA: "Pay by any UPI app" with generic upi://pay URI
    const payAnyBtn = page.getByTestId('pay-any-upi-btn');
    await expect(payAnyBtn).toBeVisible();
    await expect(payAnyBtn).toContainText('Pay by any UPI app');
    const upiHref = await payAnyBtn.getAttribute('href');
    expect(upiHref).toMatch(/^upi:\/\/pay\?/);
    expect(upiHref).toContain('pa=hooksandknots.test@okaxis');
    expect(upiHref).toContain('pn=Hooks%20%26%20Knots');
    expect(upiHref).toContain('am=999.00');
    expect(upiHref).toContain('cu=INR');

    // Dynamic QR also visible & properly sized with zero horizontal overflow
    const qrImg = page.locator('img[alt*="UPI QR Code"]');
    await expect(qrImg).toBeVisible();
    const box = await qrImg.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(200);
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(hasOverflow).toBe(false);

    // Click triggers initiation ping + graceful missing-app fallback (since desktop Chromium has no UPI app installed)
    await payAnyBtn.click();
    await expect(page.getByText(/UPI App Could Not Be Launched Automatically/i)).toBeVisible({ timeout: 5000 });

    // Clicking "Already completed payment?" shows Section 7 return confirmation checklist
    await page.getByRole('button', { name: /already completed payment/i }).click();
    await expect(page.getByText('Have you completed the payment?')).toBeVisible();

    // Upload screenshot and submit -> Admin sees UPI Intent (Generic) and Payment Verification Pending
    await page.locator('#payment-screenshot-input').setInputFiles({
      name: 'android-proof.png',
      mimeType: 'image/png',
      buffer: VALID_PNG_BUFFER,
    });
    await page.getByPlaceholder(/UTR number/i).fill('UTRANDROID998877');
    await page.getByRole('button', { name: /review order & payment proof/i }).click();
    await page.getByRole('button', { name: /submit order & payment proof/i }).click();
    await page.waitForURL(/\/order-confirmation/);
    await expect(page.getByText(/Payment Verification Pending/i)).toBeVisible();

    await page.goto('http://localhost:5174/login');
    await page.locator('input[type="email"]').fill('admin@hooks-knots.com');
    await page.locator('input[type="password"]').fill('admin123');
    await page.getByRole('button', { name: /sign in|login/i }).click();
    await page.waitForURL(/.*dashboard.*/);
    await page.goto('http://localhost:5174/payments');
    await expect(page.getByText(/UPI Intent \(Generic\)/i).first()).toBeVisible();

    await context.close();
  });

  test('4. iOS Safari Fallback & Supported App-Specific Deep Links (390x844)', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    });
    const page = await context.newPage();

    await page.goto('http://localhost:5173/login');
    await page.locator('input[name="email"]').fill('user@gmail.com');
    await page.locator('input[name="password"]').fill('user123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL('http://localhost:5173/');

    await page.goto('http://localhost:5173/shop');
    await page.getByRole('button', { name: /buy now/i }).first().click();
    await page.waitForURL(/\/checkout/);

    await page.locator('input[name="phone"]').fill('9876543210');
    await page.locator('input[name="delivery_phone"]').fill('9876543210');
    await page.locator('input[name="address_line"]').fill('22 Marine Drive');
    await page.locator('input[name="city"]').fill('Mumbai');
    await page.locator('input[name="state"]').fill('Maharashtra');
    await page.locator('input[name="pincode"]').fill('400020');
    await page.getByRole('button', { name: /continue to upi qr payment/i }).click();

    // Generic Android "Pay by any UPI app" must NOT appear on iOS
    await expect(page.getByTestId('pay-any-upi-btn')).toHaveCount(0);
    await expect(page.getByText(/Scan the dynamic QR code below using another phone/i)).toBeVisible();
    await expect(page.locator('img[alt*="UPI QR Code"]')).toBeVisible();

    // Validated iOS app-specific links present
    await expect(page.getByRole('link', { name: 'Google Pay' })).toHaveAttribute('href', /^gpay:\/\/upi\/pay\?/);
    await expect(page.getByRole('link', { name: 'PhonePe' })).toHaveAttribute('href', /^phonepe:\/\/pay\?/);
    await expect(page.getByRole('link', { name: 'Paytm' })).toHaveAttribute('href', /^paytmmp:\/\/pay\?/);

    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(hasOverflow).toBe(false);

    await context.close();
  });

  test('5. Checkout UI File Validation, Admin Settings Config, Rejection & Customer Resubmission', async ({ page }) => {
    // Customer signs in and creates an order
    await page.goto('/login');
    await page.locator('input[name="email"]').fill('user@gmail.com');
    await page.locator('input[name="password"]').fill('user123');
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
    await page.locator('table').getByRole('button', { name: 'Review' }).first().click();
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

    // Admin Settings: Upload & inspect a merchant QR image, extract VPA + MCC, and save
    await page.goto('http://localhost:5174/settings');
    await expect(page.getByText('UPI Payment Configuration')).toBeVisible();
    const generatedMerchantQr = await QRCode.toBuffer('upi://pay?pa=extracted.merchant@okaxis&pn=Hooks%20%26%20Knots&mc=5999', {
      type: 'png',
      width: 300,
      margin: 2,
    });
    await page.locator('input[type="file"][accept*="image/png"]').setInputFiles({
      name: 'merchant-qr.png',
      mimeType: 'image/png',
      buffer: generatedMerchantQr,
    });
    await expect(page.getByText(/Extracted VPA:/i)).toBeVisible();
    await expect(page.getByText('extracted.merchant@okaxis', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/MCC: 5999/i).first()).toBeVisible();
    await expect(page.getByText(/New UPI QR extracted and activated/i)).toBeVisible();
    await expect(page.locator('img[alt="Live Dynamic UPI QR Preview"]')).toBeVisible();
    await page.getByRole('button', { name: /save upi settings/i }).click();
    await expect(page.getByText(/UPI payment & instant alert settings saved/i)).toBeVisible();
  });
});
