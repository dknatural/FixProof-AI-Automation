import { readFileSync } from 'node:fs';
import { expect, origin, story, test } from '../fixtures/billing';
import { subscription } from '../fixtures/stripe-lifecycle';
import { criterion } from '../fixtures/fixproof-reports';

story('FPAI-13');

test('FPAI-10 FPAI-11 FPAI-13 FPAI-6 FPAI-9 L09-01 AC pending verifies paid AI repair, isolation and quota',
  async ({ page, customer: free }) => {
    // The AI endpoint accepts only port 3000. Browser cookies are shared across loopback ports.
    for (const id of ['FPAI-10', 'FPAI-11', 'FPAI-6', 'FPAI-9']) criterion(test.info(), id, ['AC pending']);
    const paidContext = await page.context().browser()!.newContext({ baseURL: origin });
    try {
      const paid = await paidContext.newPage();
      const checkout = await subscription(paid, 'AI');
      const counter = () => readFileSync(process.env.FIXPROOF_TEST_PROVIDER_CALLS!, 'utf8').length;
      const before = counter();
      const source = "expect(await status.textContent()).toBe('Ready');";
      const investigate = (client: typeof page, code: string, consent = true) => client.request.post('http://127.0.0.1:3000/api/investigate', {
        headers: { origin: 'http://127.0.0.1:3000' }, maxRedirects: 0,
        data: { consent, evidence: 'Synthetic delayed status text', source: code },
      });
      const denied = async (client: typeof page) => {
        const result = await investigate(client, source);
        expect(result.status()).toBe(403);
        expect(await result.json()).toEqual({ error: 'AI investigation requires an active Individual entitlement.' });
      };
      await denied(paid);
      for (const reason of ['declined', 'wrong amount'] as const) {
        await checkout.rejectUnverifiedPayment(reason);
        await checkout.plan('Free');
        await denied(paid);
      }
      await checkout.deliver(checkout.paid);
      await checkout.deliver(checkout.paid);
      await checkout.plan('Individual');
      await free.goto('/billing');
      await expect(free.getByText(/^Current plan:/)).toHaveText('Current plan: Free');
      await denied(free);
      // The local JWT lasts 15 seconds. Start the paid API phase with a fresh login.
      await paidContext.clearCookies();
      await checkout.signInAgain();
      const unconsented = await investigate(paid, source, false);
      expect(unconsented.status()).toBe(400);
      expect(await unconsented.json()).toEqual({ error: 'Consent and valid evidence are required.' });
      expect(counter()).toBe(before);

      let previous = 0;
      for (const code of [source, '', source + source, 'unrelated', source]) {
        const response = await investigate(paid, code);
        expect(response.status()).toBe(200);
        const result = await response.json();
        expect(result.usage).toEqual({ input_tokens: 1, output_tokens: 1 });
        expect(result.estimatedCost).toBeGreaterThan(0);
        expect(result.monthlyEstimatedCost).toBeGreaterThan(previous);
        previous = result.monthlyEstimatedCost;
        expect(result.structured.recommendedSteps).toContain('Rerun the affected test');
        if (code === source) {
          expect(result.structured.repair).toMatchObject({ original: source,
            replacement: "await expect(status).toHaveText('Ready');" });
          expect(result.analysis).toContain('Suggested replacement (unverified)');
          expect(result.analysis).toContain('human review required');
        } else {
          expect(result.structured.repair).toBeNull();
          expect(result.structured.suggestedFix).toBeNull();
        }
      }
      expect(counter() - before).toBe(5 * 'mock\n'.length);
      const after = counter();
      const blocked = await investigate(paid, source);
      expect(blocked.status()).toBe(429);
      expect(await blocked.json()).toEqual({ error: 'Local request limit reached. Try again shortly.' });
      expect(counter()).toBe(after);
    } finally {
      await paidContext.close();
    }
  });

test('FPAI-12 FPAI-13 L12-04 AC pending annual grace, renewal and refund replay preserve invoice ownership', async ({ page }) => {
  criterion(test.info(), 'FPAI-12', ['AC pending']);
  const checkout = await subscription(page, 'RENEW');
  await checkout.deliver(checkout.paid);
  await checkout.plan('Free');
  await checkout.deliver(checkout.failed);
  await checkout.plan('Individual');
  await checkout.deliver(checkout.earlierFailure);
  await checkout.plan('Free');
  await checkout.deliver(checkout.failed);
  await checkout.plan('Free');
  await checkout.deliver(checkout.renewal);
  await checkout.deliver(checkout.failed);
  await checkout.deliver(checkout.paid);
  await checkout.plan('Individual');
  const portal = await page.request.post('/api/billing/portal', { headers: { origin }, maxRedirects: 0 });
  expect(portal.status()).toBe(200);
  expect(await portal.json()).toEqual({ url: 'https://billing.stripe.com/' + checkout.customer });
  await checkout.deliver(checkout.refund('initial'));
  await checkout.plan('Individual');
  const refund = checkout.refund('renewed');
  await checkout.deliver(refund);
  await checkout.plan('Free');
  await checkout.deliver(refund);
  await checkout.deliver(checkout.renewal);
  await checkout.plan('Free');
});

test('FPAI-12 FPAI-13 L12-05 AC pending ended subscription loses paid access despite unexpired invoice', async ({ page }) => {
  criterion(test.info(), 'FPAI-12', ['AC pending']);
  const checkout = await subscription(page, 'CANCEL');
  await checkout.deliver(checkout.paid);
  await checkout.plan('Free');
  await expect(page.getByText('Paid period ended')).toBeVisible();
  const response = await page.request.post('http://127.0.0.1:3000/api/investigate', {
    headers: { origin: 'http://127.0.0.1:3000' },
    data: { consent: true, evidence: 'Synthetic delayed status text', source: '' },
  });
  expect(response.status()).toBe(403);
  expect(await response.json()).toEqual({ error: 'AI investigation requires an active Individual entitlement.' });
});
