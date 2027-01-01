import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { criterion } from '../fixtures/fixproof-reports';

test('FPAI-2 AC pending recovery rejects foreign requests and conceals account existence',
  async ({ request, baseURL }) => {
    criterion(test.info(), 'FPAI-2', ['AC pending']);
    const email = process.env.FIXPROOF_CUSTOMER_EMAIL;
    test.skip(process.env.FIXPROOF_LOCAL_ISOLATION_VERIFIED !== 'true' ||
      baseURL !== 'http://127.0.0.1:3000' || !email, 'Requires disposable local Auth');
    const send = (address: string, origin = baseURL!) => request.post('/api/auth/recovery', {
      headers: { origin }, data: { action: 'request', email: address }, maxRedirects: 0,
    });
    expect((await send(email!, 'https://foreign.invalid')).status()).toBe(403);
    for (const address of [email!, randomUUID() + '@example.com']) {
      const response = await send(address);
      expect(response.status()).toBe(202);
      expect(await response.json()).toEqual({
        message: 'If an account can use this address, check your email for a reset link.',
      });
    }
  });
