import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

export type ReportFile = {
  name: string;
  mimeType: string;
  content: string;
};

export const mixedJUnitReport: ReportFile = {
  name: 'mixed-results.junit.xml',
  mimeType: 'application/xml',
  content: readFileSync(
    path.resolve(__dirname, 'fpai4', 'mixed-results.junit.xml'),
    'utf8',
  ),
};

export const passedJUnitReport: ReportFile = {
  name: 'passed-results.junit.xml',
  mimeType: 'application/xml',
  content: `<?xml version="1.0" encoding="UTF-8"?>
<testsuites tests="1" failures="0" skipped="0">
  <testsuite name="smoke" tests="1" failures="0" skipped="0">
    <testcase classname="smoke" name="loads dashboard" />
  </testsuite>
</testsuites>`,
};

export const playwrightJsonReport: ReportFile = {
  name: 'playwright-report.json',
  mimeType: 'application/json',
  content: JSON.stringify({
    config: {},
    suites: [
      {
        title: 'smoke',
        file: 'smoke.spec.ts',
        specs: [
          {
            title: 'renders the dashboard',
            ok: true,
            tests: [
              {
                expectedStatus: 'passed',
                projectName: 'chromium',
                results: [{ status: 'passed', duration: 12, errors: [] }],
              },
            ],
          },
        ],
      },
    ],
    stats: {
      startTime: '2026-01-01T00:00:00.000Z',
      duration: 12,
      expected: 1,
      skipped: 0,
      unexpected: 0,
      flaky: 0,
    },
  }),
};

export const cucumberJsonReport: ReportFile = {
  name: 'cucumber-report.json',
  mimeType: 'application/json',
  content: JSON.stringify([
    {
      uri: 'features/smoke.feature',
      id: 'smoke-feature',
      name: 'Smoke checks',
      keyword: 'Feature',
      elements: [
        {
          id: 'smoke-feature;opens-dashboard',
          name: 'opens the dashboard',
          type: 'scenario',
          steps: [
            {
              keyword: 'When ',
              name: 'the dashboard opens',
              result: { status: 'passed', duration: 12 },
            },
          ],
        },
      ],
    },
  ]),
};

export function reportFile(
  report: ReportFile,
  name = report.name,
): { name: string; mimeType: string; buffer: Buffer } {
  return {
    name,
    mimeType: report.mimeType,
    buffer: Buffer.from(report.content),
  };
}

export async function selectReports(
  page: Page,
  reports: ReportFile[],
): Promise<void> {
  await page.locator('input[type="file"]').setInputFiles(
    reports.map((report) => reportFile(report)),
  );
}

export async function analyzeReports(
  page: Page,
  reports: ReportFile[] = [mixedJUnitReport],
): Promise<void> {
  await page.goto('/');
  await selectReports(page, reports);
  await page.getByRole('button', { name: 'Analyze reports' }).click();
  await expect(page.getByText('Analysis complete', { exact: true })).toBeVisible();
}

export function criterion(testInfo: {
  annotations: { type: string; description?: string }[];
}, story: string, acceptanceCriteria: string[]): void {
  testInfo.annotations.push({
    type: 'jiraAcceptanceCriterion',
    description: `${story} ${acceptanceCriteria.join(', ')}`,
  });
}
