import { test, expect } from '@playwright/test';

const API_BASE = 'http://localhost:5000/api';

test.describe('Storefront Experience, Customizations, Reviews, Stock Alerts & Policies', () => {
  test.beforeEach(async ({ request }) => {
    if (process.env.PW_MOCK_BACKEND === 'true') {
      await request.post(`${API_BASE}/__test/reset`);
    }
  });

  test('Product Detail customizations carry to Cart & Order, plus Back-in-Stock & Review Moderation', async ({ page, request }) => {
    // 1. Open Product Detail via slug, customize yarn + wrapping + gift note, add to Cart
    await page.goto('/product/crimson-rose-crochet-bouquet');
    await expect(page.getByRole('heading', { name: 'Crimson Rose Crochet Bouquet' })).toBeVisible();
    await page.getByRole('button', { name: 'Blush Pink & Cream' }).click();
    await page.locator('select').selectOption('Pastel Tissue & Satin Ribbon');
    await page.getByPlaceholder(/birthday, anniversary/i).fill('Happy Anniversary Mom!');
    await page.getByRole('button', { name: /add to cart/i }).click();

    await page.goto('/cart');
    await expect(page.getByText('Blush Pink & Cream')).toBeVisible();
    await expect(page.getByText('Pastel Tissue & Satin Ribbon')).toBeVisible();
    await expect(page.getByText(/Happy Anniversary Mom!/)).toBeVisible();

    // 2. Out-of-stock product shows Notify Me waitlist and subscribes cleanly
    await page.goto('/product/limited-orchid-stem');
    await expect(page.getByRole('heading', { name: /notify me when restocked/i })).toBeVisible();
    await page.getByPlaceholder(/enter your email address/i).fill('waitlist@example.com');
    await page.getByRole('button', { name: 'Notify Me' }).click();
    await expect(page.getByText(/you're on the waitlist/i)).toBeVisible();

    // 3. Submit a customer review and moderate it in Admin -> Reviews
    await page.goto('/product/crimson-rose-crochet-bouquet');
    await page.getByRole('button', { name: /write a review/i }).click();
    await page.getByPlaceholder('Priya Sharma').fill('Aarti Mehta');
    await page.getByPlaceholder('you@example.com').fill('aarti@example.com');
    await page.getByPlaceholder(/yarn quality/i).fill('Every rose stitch is delicate and super neat.');
    await page.getByRole('button', { name: /submit review/i }).click();
    await expect(page.getByText(/will appear once approved/i)).toBeVisible();

    // 4. Submit Custom & Bulk Order Inquiry
    await page.goto('/custom-orders');
    await page.getByPlaceholder('Full name').fill('Rhea Kapoor');
    await page.getByPlaceholder('you@example.com').fill('rhea@example.com');
    await page.getByPlaceholder('+91 98765 43210').fill('9876501234');
    await page.getByPlaceholder(/preferred shades/i).fill('Need 25 peach tulip stems with name tags.');
    await page.getByRole('button', { name: /submit custom & bulk request/i }).click();
    await expect(page.getByText(/will reply within 24 hours/i)).toBeVisible();

    // 5. Legal & Trust Footer Pages load cleanly
    for (const route of ['/shipping-policy', '/refund-policy', '/privacy-policy']) {
      await page.goto(route);
      await expect(page.locator('h1')).toBeVisible();
    }

    // 6. Admin approves Review and views Bulk Inquiry
    await page.goto('http://localhost:5174/login');
    await page.locator('input[type="email"]').fill('admin@hooks-knots.com');
    await page.locator('input[type="password"]').fill('admin123');
    await page.getByRole('button', { name: /login|sign in/i }).click();
    await page.waitForURL(/.*dashboard.*/);

    await page.goto('http://localhost:5174/reviews');
    await expect(page.getByText('Aarti Mehta')).toBeVisible();
    await page.getByRole('button', { name: 'Approve' }).first().click();

    await page.goto('http://localhost:5174/inquiries');
    await expect(page.getByText(/Rhea Kapoor/)).toBeVisible();

    // Approved review now displays on storefront Product Detail
    await page.goto('/product/crimson-rose-crochet-bouquet');
    await expect(page.getByText('Every rose stitch is delicate and super neat.')).toBeVisible();

    // 7. Public Order Tracking lookup (creates order via API and verifies /track-order UI)
    const custLogin = await request.post(`${API_BASE}/auth/user/login`, {
      data: { email: 'user@gmail.com', password: 'user123' },
    });
    const token = (await custLogin.json()).data.token;
    const orderRes = await request.post(`${API_BASE}/orders`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        customer: { first_name: 'Yash', last_name: 'User', email: 'user@gmail.com', phone: '9876543210' },
        address: { full_name: 'Yash User', phone: '9876543210', address_line: '42 Studio Road', city: 'Pune', state: 'MH', pincode: '411001', country: 'India' },
        items: [{ product_id: 1, quantity: 1, customizations: { yarn_color: 'Blush Pink & Cream', gift_note: 'For Grandma' } }],
      },
    });
    const createdOrderNum = (await orderRes.json()).data.orderNumber;

    await page.goto('/track-order');
    await page.getByPlaceholder(/HK-20261128/i).fill(createdOrderNum);
    await page.getByPlaceholder(/you@example.com or 9876543210/i).fill('user@gmail.com');
    await page.getByRole('button', { name: /track order status/i }).click();
    await expect(page.getByText(createdOrderNum)).toBeVisible();
    await expect(page.getByText(/For Grandma/)).toBeVisible();
    await expect(page.getByRole('button', { name: /upload upi proof/i })).toBeVisible();
  });
});
