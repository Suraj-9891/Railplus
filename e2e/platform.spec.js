import { test, expect } from '@playwright/test';

test.describe('RailPulse Platform Smoke & Responsive Layout', () => {
  test('renders home page, navigates to search/pnr/faq without horizontal overflow', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/Tatkal Booking Assistance/i)).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);

    await page.goto('/pnr-status');
    await expect(page.getByText(/Live PNR Status Tracker/i)).toBeVisible();

    await page.goto('/fare-info');
    await expect(page.getByText(/AC Tatkal: 10:00 AM IST/i)).toBeVisible();

    await page.goto('/faq');
    await expect(page.getByText(/Frequently Asked Questions/i)).toBeVisible();
  });
});
