import { expect, test } from '@playwright/test';
import { analyzeReports, criterion } from '../fixtures/fixproof-reports';

test('FPAI-6 AC-28 and AC-29 require human review and do not patch or execute code automatically', async ({ page }) => {
  criterion(test.info(), 'FPAI-6', ['AC-28', 'AC-29']);
  const investigationRequests: string[] = [];
  page.on('request', (request) => {
    if (/\/investigate(?:[/?#]|$)/i.test(request.url())) {
      investigationRequests.push(request.url());
    }
  });

  await analyzeReports(page);
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('button', { name: 'Failure Groups' })
    .click();

  await expect(page.getByText('Human review required')).toBeVisible();
  await expect(page.getByText(/No automatic patching or code execution/)).toBeVisible();
  expect(investigationRequests).toEqual([]);
});
