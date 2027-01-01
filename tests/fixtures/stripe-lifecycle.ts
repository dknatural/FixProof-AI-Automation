import { writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { checkoutSession, event, expect, origin, signIn, webhook } from './billing';

export async function subscription(page: Page, scenario: 'AI' | 'RENEW' | 'CANCEL') {
  const account = JSON.parse(process.env['LOCAL_' + scenario + '_ACCOUNT']!);
  await signIn(page, account.email, account.password);
  const interval = scenario === 'RENEW' ? 'year' : 'month';
  const amount = interval === 'year' ? 5999 : 599;
  const period = (interval === 'year' ? 365 : 30) * 86400;
  const response = await page.request.post('/api/billing/checkout?interval=' + interval, {
    headers: { origin }, maxRedirects: 0,
  });
  expect(response.status()).toBe(200);
  const session = checkoutSession((await response.json()).url, interval);
  const key = session.id.slice(-32);
  const customer = 'cus_' + key;
  const now = Math.floor(Date.now() / 1000);
  const day = 86400;
  const end = now + (scenario === 'RENEW' ? -4 * day : 15 * day);
  const price = { id: 'price_' + interval, currency: 'usd', unit_amount: amount, recurring: { interval, interval_count: 1 } };
  const item = { id: 'si_' + key, quantity: 1, price };
  const sub = { id: 'sub_' + key, customer, livemode: false, metadata: session.metadata,
    status: scenario === 'CANCEL' ? 'canceled' : 'active',
    cancel_at_period_end: scenario === 'AI',
    ended_at: scenario === 'CANCEL' ? now - day : null,
    items: { has_more: false, data: [item] } };
  const records: Record<string, unknown> = { ['/v1/subscriptions/' + sub.id]: sub };
  const base = { customer, livemode: false, currency: 'usd' };
  function invoice(label: string, start: number, finish: number, paid: boolean) {
    const suffix = label + '_' + key;
    const id = 'in_' + suffix;
    const intent = 'pi_' + suffix;
    const charge = 'ch_' + suffix;
    const status = paid ? 'paid' : 'open';
    const bill = { ...base, id, object: 'invoice', status, attempt_count: 1,
      billing_reason: label === 'initial' ? 'subscription_create' : 'subscription_cycle',
      subtotal: amount, total: amount, total_excluding_tax: amount, total_taxes: [],
      amount_due: amount, amount_paid: paid ? amount : 0, amount_remaining: paid ? 0 : amount,
      parent: { type: 'subscription_details', subscription_details: { subscription: sub.id } },
      lines: { has_more: false, data: [{ amount, quantity: 1, period: { start, end: finish },
        pricing: { price_details: { price: price.id } }, parent: { type: 'subscription_item_details',
          subscription_item_details: { subscription: sub.id, subscription_item: item.id, proration: false } } }] } };
    records['/v1/invoices/' + id] = bill;
    if (paid) {
      records['/v1/invoice_payments/' + id] = { has_more: false, data: [{ ...base, invoice: id,
        amount_paid: amount, status, payment: { type: 'payment_intent', payment_intent: intent } }] };
      records['/v1/payment_intents/' + intent] = { ...base, id: intent, amount, amount_received: amount, latest_charge: charge, status: 'succeeded' };
      records['/v1/charges/' + charge] = { ...base, id: charge, payment_intent: intent,
        amount, amount_captured: amount, paid: true, status: 'succeeded', refunded: false, amount_refunded: 0 };
    }
    return bill;
  }
  const initial = invoice('initial', end - period, end, true);
  const failed = invoice('failed', end, end + period, false);
  const renewed = invoice('renewed', end, end + period, true);
  const complete = { ...session, ...base, payment_status: 'paid', status: 'complete',
    amount_total: amount, amount_subtotal: amount,
    total_details: { amount_tax: 0, amount_discount: 0, amount_shipping: 0 }, invoice: initial.id, subscription: sub };
  records['/v1/checkout/sessions/' + session.id] = complete;
  const save = (snapshot: typeof records) =>
    writeFileSync('/tmp/stripe-' + key + '.json', JSON.stringify(snapshot));
  save(records);
  const paid = event('checkout.session.completed', complete);
  return {
    customer,
    paid,
    // Distinct deliveries for the same renewal period. The earlier failure
    // must shorten the grace window even when delivered second.
    failed: event('invoice.payment_failed', failed, now - 71 * 3600),
    earlierFailure: event('invoice.payment_failed', failed, now - 73 * 3600, 'evt_earlier_'),
    renewal: event('invoice.paid', renewed),
    async rejectUnverifiedPayment(reason: 'declined' | 'wrong amount') {
      const intent = 'pi_initial_' + key;
      const override = reason === 'declined'
        ? { ['/v1/payment_intents/' + intent]: { ...base, id: intent,
          status: 'requires_payment_method', last_payment_error: { code: 'card_declined' } } }
        : { ['/v1/invoices/' + initial.id]: { ...initial, amount_due: 600 } };
      save({ ...records, ...override });
      try {
        const result = await webhook(page.request, paid);
        expect(result.status()).toBe(503);
        expect(await result.json()).toEqual({ error: 'Verified Stripe event could not be applied.' });
      } finally {
        save(records);
      }
    },
    signInAgain: () => signIn(page, account.email, account.password),
    refund(label: 'initial' | 'renewed') {
      const id = 'ch_' + label + '_' + key;
      const path = '/v1/charges/' + id;
      records[path] = { ...(records[path] as object), refunded: true, amount_refunded: amount };
      records['/v1/refunds/' + id] = { has_more: false,
        data: [{ charge: id, currency: 'usd', amount, status: 'succeeded' }] };
      save(records);
      const charge = { object: 'charge', livemode: false, id };
      return event('charge.refunded', charge);
    },
    async deliver(body: string) {
      expect((await webhook(page.request, body)).status()).toBe(204);
    },
    async plan(name: 'Free' | 'Individual') {
      await page.goto('/billing');
      await expect(page.getByText(/^Current plan:/)).toHaveText('Current plan: ' + name);
      if (name === 'Individual') await expect(page.getByText(interval === 'year' ? 'Annual billing' : 'Monthly billing', { exact: true })).toBeVisible();
    },
  };
}
