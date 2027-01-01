// Loaded only in the isolated Next.js process. Never forward Stripe traffic.
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input.url ?? input);
  if (url.hostname !== 'api.stripe.com') return originalFetch(input, init);
  const request = new Request(input, init);
  const path = url.pathname;
  if (path === '/v1/billing_portal/sessions') {
    const form = new URLSearchParams(await request.text());
    const customer = form.get('customer');
    if (!/^cus_[a-f0-9]{32}$/.test(customer) || form.get('configuration') !== 'bpc_local' ||
        form.get('return_url') !== process.env.FIXPROOF_STRIPE_LOCAL_ORIGIN + '/billing') {
      return new Response(null, { status: 400 });
    }
    return Response.json({ customer, livemode: false, url: 'https://billing.stripe.com/' + customer });
  }
  // A scenario supplies immutable Stripe resource snapshots for its own attempt.
  const invoice = url.searchParams.get('invoice') ||
    url.searchParams.get('payment[payment_intent]')?.replace(/^pi_/, 'in_');
  const resource = invoice || url.searchParams.get('charge');
  const key = (resource || path.split('/').pop()).match(/([a-f0-9]{32})$/)?.[1];
  if (key) {
    const fs = require('node:fs');
    const file = '/tmp/stripe-' + key + '.json';
    if (fs.existsSync(file)) {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      const record = data[resource ? path + '/' + resource : path];
      if (record) return Response.json(record);
    }
  }
  const price = path.match(/^\/v1\/prices\/price_(month|year)$/);
  if (price) return Response.json({
    id: 'price_' + price[1], active: true, livemode: false, currency: 'usd',
    unit_amount: price[1] === 'month' ? 599 : 5999,
    recurring: { interval: price[1], interval_count: 1 },
  });
  const session = id => ({ id, status: 'open', livemode: false, url: 'https://checkout.stripe.com/' + id });
  if (path === '/v1/checkout/sessions' && request.method === 'POST') {
    const form = new URLSearchParams(await request.text());
    const attempt = form.get('metadata[fixproof_attempt]');
    const priceId = form.get('line_items[0][price]');
    if (!attempt || !/^price_(month|year)$/.test(priceId) ||
        request.headers.get('idempotency-key') !== 'fixproof-sandbox-' + attempt ||
        form.get('mode') !== 'subscription' || form.get('line_items[0][quantity]') !== '1' ||
        ['success_url', 'cancel_url'].some(k => form.get(k) !== 'http://127.0.0.1:3001/billing')) {
      return new Response(null, { status: 400 });
    }
    return Response.json({ ...session('cs_test_' + priceId + '_' + attempt.replaceAll('-', '')),
      metadata: { fixproof_attempt: attempt } });
  }
  if (path.startsWith('/v1/checkout/sessions/')) return Response.json(session(path.split('/').pop()));
  return new Response(null, { status: 404 });
};
