// Run only with FIXPROOF_SOURCE set to a reviewed, local V1 checkout.
// No network, SMTP or real billing. The trace checks are an acceptance oracle,
// not an implementation of a production scheduler or evidence of provider delivery.
const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const crypto = require('node:crypto');
const read = file => readFileSync(file, 'utf8');
if (!process.env.FIXPROOF_SOURCE) {
  test.skip('Annual notice checks require a local FIXPROOF_SOURCE checkout', () => {});
} else {
const lib = join(process.env.FIXPROOF_SOURCE, 'src/lib/billing');
function load(file, deps, globals = {}) {
  const code = ts.transpileModule(read(join(lib, file)), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, allowJs: true },
    fileName: file.replace('.mjs', '.js'),
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { ...globals, exports, require(id) {
    if (!Object.hasOwn(deps, id)) throw Error('Unexpected dependency');
    return deps[id];
  }});
  return exports;
}
const pricing = load('pricing.mjs', {});
const mock = { URL, URLSearchParams, Request, Response, fetch() { throw Error('External fetch blocked'); } };
vm.runInNewContext(read(join(__dirname, '../../scripts/local-regression/mock-stripe.cjs')), mock);
const billing = load('stripeSandbox.ts', { './pricing.mjs': pricing, 'node:crypto': crypto },
  { URL, URLSearchParams, Request, Response, Headers, AbortSignal, Buffer, fetch: mock.fetch });

test('V1 annual Checkout binds the mock annual price and attempt', async () => {
  expect(pricing.individualPrices.year).toBe(5999);
  const result = await billing.createCheckout({
    key: ['rk','test','fixture'].join('_'), origin: 'http://127.0.0.1:3001', prices: { year: 'price_year' },
  }, crypto.randomUUID(), 'year');
  expect(result.id).toMatch(/^cs_test_price_year_/);
});

test('V1 signed invoice.upcoming is ignored even on replay', async () => {
  const secret = crypto.randomUUID();
  const time = 1800000000;
  const body = JSON.stringify({ id: 'evt_preview', type: 'invoice.upcoming', livemode: false,
    data: { object: { object: 'invoice', customer: 'cus_sample' } } });
  const sig = crypto.createHmac('sha256', secret).update(time + '.' + body).digest('hex');
  for (let n = 0; n < 2; n++) {
    const req = new Request('https://billing.invalid/', { method: 'POST', body,
      headers: { 'stripe-signature': 't=' + time + ',v1=' + sig } });
    expect(await billing.readSandboxWebhook(req, secret, time * 1000)).toBeNull();
  }
});

// Evaluate recorded outcomes only. Compare calendar dates in the billing zone.
// Never infer delivery from an accepted API request, a retry or a paid invoice.
const subscription = { id: 'sub_example', interval: 'year', status: 'active',
  cancelAtEnd: false, method: 'charge_automatically', email: 'subscriber@example.invalid',
  renewal: '2028-03-20' };
const notice = { id: subscription.id, renewal: subscription.renewal, date: '2028-02-19',
  to: subscription.email, base: 5999, currency: 'usd', outcome: 'delivered' };
function review(sub, records) {
  const eligible = sub.interval === 'year' && sub.status === 'active' &&
    !sub.cancelAtEnd && sub.method === 'charge_automatically';
  if (!eligible) return records.length ? 'unexpected' : 'suppressed';
  if (!records.length) return 'missing';
  if (records.length > 1) return 'duplicate';
  const r = records[0];
  if (r.id !== sub.id || r.to !== sub.email || !r.to) return 'recipient';
  if (r.renewal !== sub.renewal || Date.parse(sub.renewal) - Date.parse(r.date) !== 30 * 86400000) return 'date';
  if (r.base !== pricing.individualPrices.year || r.currency !== 'usd') return 'price';
  return r.outcome === 'delivered' ? 'verified' : 'investigate';
}
test.describe('Synthetic annual notice evidence only', () => {
  test('30 calendar days across leap day, rejects early and late', () => {
    expect(review(subscription, [notice])).toBe('verified');
    for (const date of ['2028-02-18','2028-02-20'])
      expect(review(subscription, [{ ...notice, date }])).toBe('date');
  });
  test('billing address and subscription must both match', () => {
    for (const change of [{ to: 'other@example.invalid' }, { id: 'sub_other' }])
      expect(review(subscription, [{ ...notice, ...change }])).toBe('recipient');
  });
  test('annual USD base, no monthly substitution', () => {
    for (const change of [{ base: 599 }, { currency: 'eur' }])
      expect(review(subscription, [{ ...notice, ...change }])).toBe('price');
  });
  test('flags multiple notices for the same renewal', () => {
    expect(review(subscription, [notice, { ...notice }])).toBe('duplicate');
  });
  test('canceled, nonrenewing and monthly plans excluded from annual notice', () => {
    for (const change of [{ status: 'canceled' }, { cancelAtEnd: true }, { interval: 'month' }]) {
      expect(review({ ...subscription, ...change }, [])).toBe('suppressed');
      expect(review({ ...subscription, ...change }, [notice])).toBe('unexpected');
    }
  });
  test('missing, bounced, ambiguous and pending notices cannot pass', () => {
    expect(review(subscription, [])).toBe('missing');
    for (const outcome of ['bounced','timeout','accepted'])
      expect(review(subscription, [{ ...notice, outcome }])).toBe('investigate');
  });
});
}
