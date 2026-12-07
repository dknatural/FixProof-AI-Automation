import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { analyzeReports, criterion } from '../fixtures/fixproof-reports';

test('FPAI-8 AC-01 through AC-03 and AC-22 generate a valid local evidence PDF without AI calls', async ({ page }) => {
  criterion(test.info(), 'FPAI-8', ['AC-01', 'AC-02', 'AC-03', 'AC-22']);
  const investigationRequests: string[] = [];
  page.on('request', (request) => {
    if (/\/investigate(?:[/?#]|$)/i.test(request.url())) {
      investigationRequests.push(request.url());
    }
  });

  await analyzeReports(page);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export evidence PDF' }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe('FixProof-AI-Evidence-Report.pdf');
  const filePath = await download.path();
  if (!filePath) {
    throw new Error('The evidence PDF download did not produce a readable file.');
  }

  const pdf = await readFile(filePath);
  expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdf.length).toBeGreaterThan(100);
  await expect(page.getByRole('button', { name: 'View all tests (3)' })).toBeVisible();
  expect(investigationRequests).toEqual([]);
});
