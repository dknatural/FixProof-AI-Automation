import { test } from '@playwright/test';
import { criterion } from '../fixtures/fixproof-reports';
import { expectUnauthorizedInvestigation } from '../fixtures/unauthorized-investigation';

test('FPAI-9 AC-01 rejects an unauthenticated investigation request', async ({ request }) => {
  criterion(test.info(), 'FPAI-9', ['AC-01']);
  await expectUnauthorizedInvestigation(request);
});
