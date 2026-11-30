import { expect, test } from '@playwright/test';

test('FixProof AI home page loads', async ({ page }) => {
  const response = await page.goto('/');

  expect(response?.ok()).toBeTruthy();
  await expect(page).toHaveTitle(/FixProof AI/);
});
