import { expect, test } from '@playwright/test';
import {
  analyzeReports,
  criterion,
  mixedJUnitReport,
  passedJUnitReport,
} from '../fixtures/fixproof-reports';

test.describe('FPAI-7 Business Impact and Skipped Test Analysis', () => {
  test('AC-12 provides local business impact without an AI request or false incidents', async ({ page }) => {
    criterion(test.info(), 'FPAI-7', ['AC-12']);
    const investigationRequests: string[] = [];
    page.on('request', (request) => {
      if (/\/investigate(?:[/?#]|$)/i.test(request.url())) {
        investigationRequests.push(request.url());
      }
    });

    await analyzeReports(page);
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Business Impact' })
      .click();

    await expect(page.getByRole('heading', { name: 'Business Impact Analysis' })).toBeVisible();
    await expect(page.getByText(/Local analysis — no AI charges/)).toBeVisible();
    await expect(page.getByText(/not confirmed production incidents/)).toBeVisible();
    expect(investigationRequests).toEqual([]);
  });

  test('AC-13 does not attribute business impact to all-passed reports', async ({ page }) => {
    criterion(test.info(), 'FPAI-7', ['AC-13']);
    await analyzeReports(page, [passedJUnitReport]);
    await expect(page.getByRole('button', { name: 'View failed tests (0)' })).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Business Impact' })
      .click();

    await expect(page.getByRole('heading', { name: 'Business Impact Analysis' })).toBeVisible();
    await expect(page.getByText(/Assign business workflows below/)).toBeVisible();
  });

  test('AC-14 through AC-16 distinguish skipped tests and their count', async ({ page }) => {
    criterion(test.info(), 'FPAI-7', [
      'AC-14',
      'AC-15',
      'AC-16',
    ]);
    await analyzeReports(page);
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Skipped Tests' })
      .click();

    await expect(page.getByRole('heading', { name: 'Skipped Test Intelligence' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'handles empty report' })).toBeVisible();
    await expect(page.getByText(/Unknown — 1/)).toBeVisible();
    await expect(page.getByText(/1 skipped/)).toBeVisible();
  });

  test('AC-17 preserves an explicit skipped-test reason', async ({ page }) => {
    criterion(test.info(), 'FPAI-7', ['AC-17']);
    const investigationRequests: string[] = [];
    page.on('request', (request) => {
      if (/\/investigate(?:[/?#]|$)/i.test(request.url())) {
        investigationRequests.push(request.url());
      }
    });

    for (const reason of ['Not applicable', 'Synthetic fixture unavailable']) {
      const report = {
        ...mixedJUnitReport,
        content: mixedJUnitReport.content.replace('message="Not applicable"', 'message="' + reason + '"'),
      };
      await analyzeReports(page, [report]);
      await page
        .getByRole('navigation', { name: 'Primary navigation' })
        .getByRole('button', { name: 'Skipped Tests' })
        .click();

      await page.getByRole('button', { name: 'handles empty report', exact: true }).click();
      const drawer = page.getByRole('dialog', { name: 'Skipped test investigation' });
      await expect(drawer).toBeVisible();
      const evidence = drawer.locator('p:text-is("Evidence") + pre');
      await expect(evidence).toBeVisible();
      await expect(evidence).toHaveText(reason);
    }
    expect(investigationRequests).toEqual([]);
  });

  test('AC-18 does not invent a reason when the report has none', async ({ page }) => {
    criterion(test.info(), 'FPAI-7', ['AC-18']);
    const reportWithoutSkipReason = {
      ...mixedJUnitReport,
      content: mixedJUnitReport.content.replace(' message="Not applicable"', ''),
    };
    await analyzeReports(page, [reportWithoutSkipReason]);
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Skipped Tests' })
      .click();

    await expect(page.getByText(/Unknown — 1/)).toBeVisible();
    await page.getByRole('button', { name: 'handles empty report', exact: true }).click();
    const drawer = page.getByRole('dialog', { name: 'Skipped test investigation' });
    await expect(drawer.locator('p:text-is("Evidence") + pre')).toHaveText('No skip reason supplied');
    await expect(drawer.getByText('Intent: Unknown', { exact: true })).toBeVisible();
  });
});
