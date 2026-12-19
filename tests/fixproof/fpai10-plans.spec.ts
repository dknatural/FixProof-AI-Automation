import { expect, story, test } from '../fixtures/billing';

story('FPAI-10');

test('FPAI-10 L10-01 AC pending requires login for billing', async ({ page }) => {
  await page.goto('/billing');
  await expect(page).toHaveURL(/\/login$/);
});

test('FPAI-10 L10-02 AC pending compares Free limits and Individual USD intervals', async ({ customer }) => {
  await customer.goto('/billing');
  await expect(customer.getByText(/^Current plan:/)).toHaveText('Current plan: Free');
  const comparison = customer.getByRole('region', { name: 'Compare plans' });
  await expect(comparison).toContainText('Free · $0');
  await expect(comparison).toContainText('10 reports, 5 MB per report and 50 MB total');
  await expect(comparison).toContainText('AI investigation, root cause analysis, and code repair suggestions');
  for (const [name, price, renewal] of [
    ['Monthly', '$5.99', 'Billed monthly'], ['Annual', '$59.99', 'Billed annually'],
  ] as const) {
    const plan = customer.getByRole('region', { name: 'Individual ' + name });
    await expect(plan.getByText(price, { exact: true })).toBeVisible();
    await expect(plan.getByText(renewal)).toBeVisible();
    await expect(plan.getByRole('button')).toBeEnabled();
  }
  await expect(customer.getByText('Save $11.89/year')).toBeVisible();
});
