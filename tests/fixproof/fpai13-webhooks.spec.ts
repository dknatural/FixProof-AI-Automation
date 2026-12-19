import { expect, story, test, webhook } from '../fixtures/billing';

story('FPAI-13');

const event = JSON.stringify({ id: 'evt_local', type: 'unhandled.local', livemode: false });

for (const [id, scenario, age, body] of [
  ['L13-01', 'tampered body', 0, event + ' '],
  ['L13-02', 'stale signature', 310, event],
  ['L13-03', 'future signature', -310, event],
  ['L13-04', 'live-mode payload', 0, event.replace('false', 'true')],
] as const) {
  test('FPAI-13 ' + id + ' AC pending rejects ' + scenario, async ({ request }) => {
    const response = await webhook(request, body, age, id === 'L13-01' ? event : body);
    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ error: 'Stripe event could not be verified.' });
  });
}

test('FPAI-13 L13-05 AC pending acknowledges repeated signed unrelated events', async ({ request }) => {
  for (let delivery = 0; delivery < 2; delivery++) {
    expect((await webhook(request, event)).status()).toBe(204);
  }
});
