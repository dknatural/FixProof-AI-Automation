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
  // The frozen jsPDF exporter uses uncompressed literal text operators for ASCII.
  const text = Array.from(pdf.toString('latin1').matchAll(/\(((?:\\.|[^\\()])*)\)\s*Tj/g),
    match => match[1]!.replace(/\\([()\\])/g, '$1')).join(' ').replace(/\s+/g, ' ');
  expect(text).toContain('Source: mixed-results.junit.xml');
  expect(text).toContain('Total: 3 Passed: 1 Failed: 1 Skipped: 1');
  expect(text).toContain('Pass rate: 33.3%');
  expect(text).toContain('rejects invalid password / authentication');
  expect(text).toContain('reports: 0/1 passed; 0 failed; 1 skipped');
  // A truncated download can still have a valid header and filename.
  const trailer = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(pdf.subarray(-1024).toString('latin1'));
  expect(trailer, 'PDF must end with a cross-reference offset and EOF marker').not.toBeNull();
  const offset = Number(trailer![1]);
  expect(offset).toBeLessThan(pdf.length);
  // PDF permits either a classic xref table or an indirect xref stream object.
  expect(pdf.subarray(offset, offset + 64).toString('ascii')).toMatch(/^(?:xref\s|\d+\s+\d+\s+obj\b)/);
  await expect(page.getByRole('button', { name: 'View all tests (3)' })).toBeVisible();
  expect(investigationRequests).toEqual([]);
});
