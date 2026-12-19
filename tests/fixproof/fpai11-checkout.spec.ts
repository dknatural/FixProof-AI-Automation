import { checkoutSession, denied, event, expect, origin, story, test, webhook } from '../fixtures/billing';

story('FPAI-11');

test('FPAI-11 L11-05 AC pending checkout redirect, unpaid completion and cancel return keep Free', async ({ customer }) => {
  await customer.route('https://checkout.stripe.com/**', route => route.fulfill({
    contentType: 'text/html', body: '<a href="' + origin + '/billing">Cancel checkout</a>',
  }));
  await customer.goto('/billing');
  await customer.getByRole('button', { name: 'Upgrade monthly' }).click();
  await expect(customer).toHaveURL(/^https:\/\/checkout\.stripe\.com\/cs_test_/);
  const session = checkoutSession(customer.url(), 'month');
  try {
    const unpaid = { ...session, payment_status: 'unpaid', status: 'complete' };
    expect((await webhook(customer.request, event('checkout.session.completed', unpaid))).status()).toBe(204);
    await customer.getByRole('link', { name: 'Cancel checkout' }).click();
    await expect(customer).toHaveURL(origin + '/billing');
    await expect(customer.getByText(/^Current plan:/)).toHaveText('Current plan: Free');
    await expect(customer.getByRole('button', { name: 'Resume monthly Checkout' })).toBeEnabled();
    await expect(customer.getByRole('button', { name: 'Upgrade annually' })).toBeDisabled();
  } finally {
    expect((await webhook(customer.request, event('checkout.session.expired', session))).status()).toBe(204);
  }
});

test('FPAI-11 L11-01 AC pending denies both anonymous checkout intervals', async ({ request }) => {
  for (const interval of ['month', 'year']) {
    await denied(request, 'checkout?interval=' + interval, 401, 'Eligible account required.');
  }
});

test('FPAI-11 L11-02 AC pending rejects unsupported intervals and foreign origins', async ({ request }) => {
  await denied(request, 'checkout?interval=week', 400, 'Unknown billing interval.');
  await denied(request, 'checkout', 403, 'Local origin required.', 'https://foreign.invalid');
});

for (const [id, interval, other] of [['L11-03', 'month', 'year'], ['L11-04', 'year', 'month']] as const) {
  test('FPAI-11 ' + id + ' AC pending resumes ' + interval + ' checkout and handles expiration', async ({ customer }) => {
    const request = customer.request;
    const open = async () => {
      const response = await request.post('/api/billing/checkout?interval=' + interval,
        { headers: { origin }, maxRedirects: 0 });
      expect(response.status()).toBe(200);
      return (await response.json()).url as string;
    };
    const url = new URL(await open());
    expect(url.origin).toBe('https://checkout.stripe.com');
    const expired = event('checkout.session.expired', checkoutSession(url.href, interval));
    try {
      expect(await open()).toBe(url.href);
      await denied(request, 'checkout?interval=' + other, 409,
        'An existing subscription or Checkout must be resolved first.');
    } finally {
      expect((await webhook(request, expired)).status()).toBe(204);
    }
    expect((await webhook(request, expired)).status()).toBe(204);
    await customer.goto('/billing');
    await expect(customer.getByText(/^Current plan:/)).toHaveText('Current plan: Free');
    await expect(customer.getByRole('button', { name: 'Upgrade monthly' })).toBeEnabled();
    await expect(customer.getByRole('button', { name: 'Upgrade annually' })).toBeEnabled();
  });
}
