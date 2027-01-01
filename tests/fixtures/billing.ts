import { createHmac } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';
import { test as base, expect } from '../../src/fixtures/base.test';
import { AuthenticationPage } from '../../src/pages/authentication.page';
import { env } from '../../config/env';
import { criterion } from './fixproof-reports';

export { expect };
export const origin = 'http://127.0.0.1:3001';
export async function signIn(page: Page, email: string, password: string) {
  const auth = new AuthenticationPage(page);
  await auth.open();
  await auth.login(email, password);
  await expect(page).toHaveURL(origin + '/', { timeout: 30_000 });
}
export const test = base.extend<{ customer: Page }>({
  baseURL: origin,
  customer: async ({ page }, use) => {
    await signIn(page, env.customerEmail!, env.customerPassword!);
    await use(page);
  },
});

export function story(id: string) {
  test.beforeEach(({ baseURL }, info) => {
    criterion(info, id, ['AC pending']);
    test.skip(env.name !== 'local' || baseURL !== origin ||
      process.env.FIXPROOF_LOCAL_ISOLATION_VERIFIED !== 'true' ||
      !process.env.LOCAL_WEBHOOK_SECRET, 'Requires the isolated billing runner');
  });
}

export async function denied(request: APIRequestContext, path: string, status: number,
  error: string, source = origin) {
  const response = await request.post('/api/billing/' + path, {
    headers: { origin: source }, maxRedirects: 0,
  });
  expect(response.status()).toBe(status);
  expect(await response.json()).toEqual({ error });
  expect(response.headers()['cache-control']?.split(',').map(value => value.trim())).toContain('no-store');
}

export function webhook(request: APIRequestContext, data: string, age = 0, signed = data) {
  const timestamp = Math.floor(Date.now() / 1000) - age;
  const digest = createHmac('sha256', process.env.LOCAL_WEBHOOK_SECRET!)
    .update(timestamp + '.' + signed).digest('hex');
  return request.post('/api/billing/webhook', {
    data, maxRedirects: 0, headers: { 'stripe-signature': 't=' + timestamp + ',v1=' + digest },
  });
}

export function checkoutSession(url: string, interval: string) {
  const destination = new URL(url);
  expect(destination.origin).toBe('https://checkout.stripe.com');
  const id = destination.pathname.slice(1);
  expect(id).toMatch(new RegExp('^cs_test_price_' + interval + '_[a-f0-9]{32}$'));
  const attempt = id.slice(-32).replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
  return { id, object: 'checkout.session', mode: 'subscription', livemode: false,
    metadata: { fixproof_attempt: attempt } };
}

export function event(type: string, object: { id: string }, created = Math.floor(Date.now() / 1000), prefix = 'evt_') {
  return JSON.stringify({ id: prefix + type.replaceAll('.', '_') + '_' + object.id,
    type, created, livemode: false, data: { object } });
}
