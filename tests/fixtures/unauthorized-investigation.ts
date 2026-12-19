import { readFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { env } from '../../config/env';

export async function expectUnauthorizedInvestigation(request: APIRequestContext): Promise<void> {
  test.skip(
    env.name !== 'local' || process.env.FIXPROOF_LOCAL_ISOLATION_VERIFIED !== 'true',
    'Requires a local run with verified outbound isolation and the deterministic AI provider mock.',
  );

  const origin = new URL(env.baseURL).origin;
  expect(['http://localhost:3000', 'http://127.0.0.1:3000']).toContain(origin);

  const counterPath = process.env.FIXPROOF_TEST_PROVIDER_CALLS ?? '';
  expect(isAbsolute(counterPath), 'Provide the active local provider mock counter file').toBe(true);

  // A missing counter cannot establish that the mock was available to observe calls.
  const before = await readFile(counterPath);
  const response = await request.post(new URL('/api/investigate', origin).href, {
    data: { report: 'synthetic unauthorized request', triggerAI: false },
    maxRedirects: 0,
  });
  const after = await readFile(counterPath);

  expect(response.status()).toBe(401);
  expect(after.equals(before), 'Unauthorized request must add zero provider calls').toBe(true);
}
