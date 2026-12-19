import { expect, test } from '@playwright/test';
import {
  criterion,
  cucumberJsonReport,
  mixedJUnitReport,
  playwrightJsonReport,
  selectReports,
} from '../fixtures/fixproof-reports';

test.describe('FPAI-4 Test Report Upload, Parsing and Validation', () => {
  test('AC-01, AC-02, AC-09 and AC-11 parse JUnit results and display accurate details', async ({ page }) => {
    criterion(test.info(), 'FPAI-4', ['AC-01', 'AC-02', 'AC-09', 'AC-11']);
    await page.goto('/');
    await selectReports(page, [mixedJUnitReport]);
    await page.getByRole('button', { name: 'Analyze reports' }).click();

    await expect(page.getByText('Analysis complete', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View all tests (3)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View passed tests (1)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View failed tests (1)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View skipped tests (1)' })).toBeVisible();
    await page.getByRole('button', { name: 'View all tests (3)' }).click();
    const results = page.getByRole('region', { name: 'Scrollable test results table' });
    await expect(results.getByText('loads dashboard')).toBeVisible();
    await expect(results.getByText('rejects invalid password')).toBeVisible();
    await expect(results.getByText('handles empty report')).toBeVisible();
    await page.getByRole('button', { name: 'Expand rejects invalid password' }).click();
    await expect(results.getByText('Invalid credentials')).toBeVisible();
  });

  for (const { report, expectedTitle } of [
    { report: playwrightJsonReport, expectedTitle: 'renders the dashboard' },
    { report: cucumberJsonReport, expectedTitle: 'opens the dashboard' },
  ]) {
    test(`AC-01 parses supported ${report.name} reports`, async ({ page }) => {
      criterion(test.info(), 'FPAI-4', ['AC-01', 'AC-02']);
      await page.goto('/');
      await selectReports(page, [report]);
      await page.getByRole('button', { name: 'Analyze reports' }).click();

      await expect(page.getByText('Analysis complete', { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'View all tests (1)' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'View passed tests (1)' })).toBeVisible();
      await page.getByRole('button', { name: 'View all tests (1)' }).click();
      const table = page.getByRole('region', { name: 'Scrollable test results table' });
      await expect(table.getByText(expectedTitle, { exact: true })).toBeVisible();
    });
  }

  test('AC-03 and AC-10 aggregate multiple reports consistently', async ({ page }) => {
    criterion(test.info(), 'FPAI-4', ['AC-03', 'AC-10']);
    await page.goto('/');
    await selectReports(page, [
      mixedJUnitReport,
      {
        ...mixedJUnitReport,
        name: 'second-report.xml',
        content: mixedJUnitReport.content.replace('loads dashboard', 'loads settings'),
      },
    ]);
    await page.getByRole('button', { name: 'Analyze reports' }).click();

    await expect(page.getByRole('button', { name: 'View all tests (6)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View passed tests (2)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View failed tests (2)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View skipped tests (2)' })).toBeVisible();
  });

  test('AC-04 and AC-05 enforce the ten-report batch limit', async ({ page }) => {
    criterion(test.info(), 'FPAI-4', ['AC-04', 'AC-05']);
    await page.goto('/');
    const reports = Array.from({ length: 11 }, (_, index) => ({
      ...mixedJUnitReport,
      name: `batch-${index + 1}.xml`,
    }));
    await selectReports(page, reports);

    await expect(page.getByText(/10 reports max/i)).toBeVisible();
    await expect(page.getByText(/10 report\(s\) selected/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Analyze reports' })).toBeEnabled();
  });

  test('AC-06, AC-07 and AC-08 reject unsupported, malformed and empty reports safely', async ({ page }) => {
    criterion(test.info(), 'FPAI-4', ['AC-06', 'AC-07', 'AC-08']);
    await page.goto('/');
    await selectReports(page, [
      { name: 'unsupported.txt', mimeType: 'text/plain', content: 'not a report' },
    ]);
    await expect(page.getByRole('alert').filter({ hasText: 'unsupported.txt' })).toContainText(
      'unsupported report format',
    );

    await page.goto('/');
    await selectReports(page, [
      { name: 'malformed.json', mimeType: 'application/json', content: '{invalid' },
    ]);
    await page.getByRole('button', { name: 'Analyze reports' }).click();
    await expect(page.getByText(/invalid|malformed|could not parse|error/i)).toBeVisible();

    await page.goto('/');
    await selectReports(page, [
      { name: 'empty.xml', mimeType: 'application/xml', content: '' },
    ]);
    await page.getByRole('button', { name: 'Analyze reports' }).click();
    await expect(page.getByText(/empty|no test results|could not parse|error/i)).toBeVisible();
  });

  test('AC-12 analyzes reports locally without calling AI investigation', async ({ page }) => {
    criterion(test.info(), 'FPAI-4', ['AC-12']);
    const investigationRequests: string[] = [];
    page.on('request', (request) => {
      if (/\/investigate(?:[/?#]|$)/i.test(request.url())) {
        investigationRequests.push(request.url());
      }
    });

    await page.goto('/');
    await selectReports(page, [mixedJUnitReport]);
    await page.getByRole('button', { name: 'Analyze reports' }).click();
    await expect(page.getByText('Analysis complete', { exact: true })).toBeVisible();
    expect(investigationRequests).toEqual([]);
  });
});
