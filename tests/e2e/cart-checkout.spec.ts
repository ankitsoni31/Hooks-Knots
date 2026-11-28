import { test, expect } from '@playwright/test';

test.describe('Cart & Checkout Navigation', () => {
  test('should show Add to Cart and Buy Now on mobile and render mobile cart cleanly', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/shop');
    await page.waitForLoadState('networkidle');

    const addBtn = page.getByRole('button', { name: /add to cart/i }).first();
    const buyNowBtn = page.getByRole('button', { name: /buy now/i }).first();
    await expect(addBtn).toBeVisible();
    await expect(buyNowBtn).toBeVisible();

    // Add to Cart keeps user on /shop and updates cart
    await addBtn.click();
    await expect(page.getByRole('button', { name: /added/i }).first()).toBeVisible();

    // Visit /cart on mobile (375x812) and verify layout, quantity controls, and zero overflow
    await page.goto('/cart');
    await expect(page.getByRole('heading', { name: /shopping cart/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /proceed to checkout/i })).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);

    // Increase quantity and remove item
    await page.getByRole('button', { name: /increase quantity/i }).first().click();
    await page.getByTitle('Remove item').first().click();
    await expect(page.getByText(/your cart is empty/i)).toBeVisible();
  });
});
