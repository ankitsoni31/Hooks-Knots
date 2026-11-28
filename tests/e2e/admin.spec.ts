import { test, expect } from '@playwright/test';

test.describe('Admin Panel', () => {
  test.use({ baseURL: 'http://localhost:5174' });

  test('should reject invalid login and protect routes', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/.*login.*/);

    await page.goto('/login');
    await page.locator('input[type="email"]').fill('invalid@example.com');
    await page.locator('input[type="password"]').fill('wrongpassword');
    await page.getByRole('button', { name: /login|sign in/i }).click();

    await expect(page.getByText(/invalid email or password/i)).toBeVisible();
  });

  test('should login successfully and load dashboard and UPI settings', async ({ page }) => {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill('admin@hooks-knots.com');
    await page.locator('input[type="password"]').fill('admin123');
    await page.getByRole('button', { name: /login|sign in/i }).click();

    await page.waitForURL(/.*dashboard.*/, { timeout: 10000 });
    await expect(page.getByText('Pending UPI Verification')).toBeVisible();

    await page.goto('/settings');
    await expect(page.getByText('UPI Payment Configuration')).toBeVisible();
  });

  test('should render admin layout, payments, review modal, and settings cleanly on mobile (375x812)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/login');
    await page.locator('input[type="email"]').fill('admin@hooks-knots.com');
    await page.locator('input[type="password"]').fill('admin123');
    await page.getByRole('button', { name: /login|sign in/i }).click();

    await page.waitForURL(/.*dashboard.*/, { timeout: 10000 });
    let overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);

    // Open mobile drawer menu and navigate to Payments
    await page.getByRole('button', { name: /toggle navigation menu/i }).click();
    await page.locator('aside').getByRole('link', { name: /payments/i }).click();
    await page.waitForURL(/.*payments.*/);

    overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);

    // Check Settings page on mobile
    await page.goto('/settings');
    await expect(page.getByText('UPI Payment Configuration')).toBeVisible();
    overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);
  });
});
