import { expect, test } from '@playwright/test';
import { env } from '../../config/env';
import { analyzeReports, criterion } from '../fixtures/fixproof-reports';

test.describe('FPAI-5 Dashboard Analytics, Failure Grouping and Filtering', () => {
  test('AC-02 and AC-03 show accurate summary metrics and pass rate', async ({ page }) => {
    criterion(test.info(), 'FPAI-5', ['AC-02', 'AC-03']);
    await analyzeReports(page);

    await expect(page.getByRole('button', { name: 'View all tests (3)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View passed tests (1)' })).toContainText('33.3% pass rate');
    await expect(page.getByRole('button', { name: 'View failed tests (1)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View skipped tests (1)' })).toBeVisible();
    await expect(page.getByText('Local pattern analysis · No AI request')).toBeVisible();
  });

  test('AC-05, AC-07 and AC-09 filter and restore test results', async ({ page }) => {
    criterion(test.info(), 'FPAI-5', ['AC-05', 'AC-07', 'AC-09']);
    await analyzeReports(page);

    await page.getByRole('button', { name: 'View failed tests (1)' }).click();
    const results = page.getByRole('region', { name: 'Test results', exact: true });
    await expect(results.getByRole('heading', { name: 'Test Results' })).toBeVisible();
    const table = results.getByRole('region', { name: 'Scrollable test results table' });
    await expect(table.getByText('rejects invalid password')).toBeVisible();
    await expect(table.getByText('loads dashboard')).toHaveCount(0);
    await expect(table.getByText('handles empty report')).toHaveCount(0);

    await results.getByRole('button', { name: 'Clear all filters' }).click();
    await expect(table.getByText('rejects invalid password')).toBeVisible();
    await expect(table.getByText('loads dashboard')).toBeVisible();
    await expect(table.getByText('handles empty report')).toBeVisible();
  });

  test('AC-12, AC-17 and AC-18 display failure groups and suite details', async ({ page }) => {
    criterion(test.info(), 'FPAI-5', ['AC-12', 'AC-17', 'AC-18']);
    await analyzeReports(page);
    const navigation = page.getByRole('navigation', { name: 'Primary navigation' });
    await navigation.getByRole('button', { name: 'Failure Groups' }).click();

    await expect(page.getByRole('heading', { name: 'Common Failure Groups' })).toBeVisible();
    await expect(page.getByText(/1 failed executions · 1 investigation groups/)).toBeVisible();
    await expect(page.getByText('Group 1: Assertion mismatch', { exact: true })).toBeVisible();

    await navigation.getByRole('button', { name: 'Dashboard', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Suite performance' })).toBeVisible();
    await expect(
      page
        .getByRole('region', { name: 'Scrollable suite performance' })
        .getByText('authentication', { exact: true }),
    ).toBeVisible();
  });

  test('AC-23 and AC-24 keep local analytics usable and deterministic', async ({ page, browser }) => {
    criterion(test.info(), 'FPAI-5', ['AC-23', 'AC-24']);
    await analyzeReports(page);
    const firstMetrics = await page.getByRole('region', { name: 'Execution metrics' }).innerText();

    for (const width of [1280, 768, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Upload reports' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'New session' })).toBeVisible();
    }

    const secondContext = await browser.newContext({ baseURL: env.baseURL });
    try {
      const secondPage = await secondContext.newPage();
      await analyzeReports(secondPage);
      const secondMetrics = await secondPage.getByRole('region', { name: 'Execution metrics' }).innerText();
      expect(secondMetrics).toBe(firstMetrics);
    } finally {
      await secondContext.close();
    }
  });
});
