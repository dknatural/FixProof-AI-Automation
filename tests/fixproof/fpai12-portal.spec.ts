import { denied, story, test } from '../fixtures/billing';

story('FPAI-12');

test('FPAI-12 L12-01 AC pending denies anonymous portal access', async ({ request }) => {
  await denied(request, 'portal', 401, 'Eligible account required.');
});

test('FPAI-12 L12-02 AC pending rejects foreign portal origins', async ({ request }) => {
  await denied(request, 'portal', 403, 'Local origin required.', 'https://foreign.invalid');
});

test('FPAI-12 L12-03 AC pending Free customer cannot open Stripe portal', async ({ customer }) => {
  await denied(customer.request, 'portal', 404, 'Stripe customer unavailable.');
});
