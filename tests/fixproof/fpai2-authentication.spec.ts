import { expect, test } from '../../src/fixtures/base.test';
import { env } from '../../config/env';
import { AuthenticationPage } from '../../src/pages/authentication.page';
import { expectUnauthorizedInvestigation } from '../fixtures/unauthorized-investigation';

const annotations = (criterion: string, caseKey: string) => [
  { type: 'jiraAcceptanceCriterion', description: criterion },
  { type: 'zephyrCaseKey', description: caseKey },
];

test.describe('FPAI-2 Authentication', () => {
  test('AC-01 validates login page elements @smoke @regression @authentication', async ({ page }) => {
    test.info().annotations.push(...annotations('AC-01', 'FPAI-T1'));
    const auth = new AuthenticationPage(page);
    await auth.open();
    await auth.expectLoginControls();
  });

  test('AC-02 validates successful login with valid credentials @smoke @regression @authentication', async ({ page }) => {
    test.info().annotations.push(...annotations('AC-02', 'FPAI-T2'));
    test.skip(!env.customerEmail || !env.customerPassword, 'Configured customer credentials are required.');

    const auth = new AuthenticationPage(page);
    await auth.open();
    await auth.login(env.customerEmail, env.customerPassword);
    // Allow the first development compilation of registration completion and the workspace.
    await expect(page).not.toHaveURL(/\/login(?:[/?#]|$)/, { timeout: 30_000 });
    await expect(page.locator('body')).not.toContainText(/sign in/i);
  });

  test('AC-03 validates login with an incorrect password @regression @authentication @security', async ({ page }) => {
    test.info().annotations.push(...annotations('AC-03', 'FPAI-T3'));
    test.skip(!env.customerEmail, 'Configured customer email is required.');

    const auth = new AuthenticationPage(page);
    await auth.open();
    await auth.login(env.customerEmail, 'invalid-password-for-negative-test');
    await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
    await expect(page.locator('body')).not.toContainText(/dashboard/i);
  });

  test('AC-04 validates login with an unregistered email @regression @authentication @security', async ({ page }) => {
    test.info().annotations.push(...annotations('AC-04', 'FPAI-T4'));

    const auth = new AuthenticationPage(page);
    await auth.open();
    await auth.login('unregistered.customer@example.invalid', 'invalid-password-for-negative-test');
    await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
  });

  test('AC-05 validates required email and password fields @regression @authentication', async ({ page }) => {
    test.info().annotations.push(...annotations('AC-05', 'FPAI-T5'));
    const auth = new AuthenticationPage(page);
    await auth.open();
    await auth.signIn.click();
    await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
    await expect(auth.email).toHaveAttribute('required', '');
    await expect(auth.password).toHaveAttribute('required', '');
    await expect.poll(async () => auth.email.evaluate((input: HTMLInputElement) => input.validity.valid)).toBe(false);
    await expect.poll(async () => auth.password.evaluate((input: HTMLInputElement) => input.validity.valid)).toBe(false);
  });

  test('AC-06 validates session persistence after browser refresh @smoke @regression @authentication', async ({ page }) => {
    test.info().annotations.push(...annotations('AC-06', 'FPAI-T6'));
    test.skip(!env.customerEmail || !env.customerPassword, 'Configured customer credentials are required.');

    const auth = new AuthenticationPage(page);
    await auth.open();
    await auth.login(env.customerEmail, env.customerPassword);
    await expect(page).not.toHaveURL(/\/login(?:[/?#]|$)/);
    await page.reload();
    await expect(page).not.toHaveURL(/\/login(?:[/?#]|$)/);
  });

  test('AC-07 validates successful logout @smoke @regression @authentication', async ({ page }) => {
    test.info().annotations.push(...annotations('AC-07', 'FPAI-T7'));
    test.skip(!env.customerEmail || !env.customerPassword, 'Configured customer credentials are required.');

    const auth = new AuthenticationPage(page);
    await auth.open();
    await auth.login(env.customerEmail, env.customerPassword);
    await expect(page).not.toHaveURL(/\/login(?:[/?#]|$)/);

    await auth.logout();
    await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
  });

  test('AC-08 validates unauthorized dashboard access @security @authentication', async ({ page }) => {
    test.info().annotations.push(...annotations('AC-08', 'FPAI-T8'));

    const dashboard = new URL('/dashboard', env.baseURL).href;
    const response = await page.goto(dashboard);
    expect(response?.status()).toBe(404);
    expect(response?.request().redirectedFrom()).toBeNull();
    await expect(page).toHaveURL(dashboard);
  });

  test('AC-09 validates unauthorized investigation API access @security @api', async ({ request }) => {
    test.info().annotations.push(...annotations('AC-09', 'FPAI-T9'));

    await expectUnauthorizedInvestigation(request);
  });
});
