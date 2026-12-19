import { ContactPage } from '../../src/pages/contact.page';
import { story, test } from '../fixtures/billing';

story('FPAI-14');

for (const [id, route, width] of [['L14-01', '/login', 1280], ['L14-02', '/signup', 360]] as const) {
  test('FPAI-14 ' + id + ' AC pending keyboard contact channels on ' + route, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(route);
    const contacts = new ContactPage(page);
    await contacts.checkChannel('Contact Us', 'contactus@fixproofai.com');
    await contacts.checkChannel('Support', 'support@fixproofai.com');
    await contacts.checkChannel('Billing Support', 'billing@fixproofai.com');
  });
}

test('FPAI-14 L14-03 AC pending authenticated billing support', async ({ customer }) => {
  await customer.goto('/billing');
  await new ContactPage(customer).checkChannel('Billing Support', 'billing@fixproofai.com');
});
