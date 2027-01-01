import { expect, test } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import { AuthenticationPage } from '../../src/pages/authentication.page';
import { criterion } from '../fixtures/fixproof-reports';

async function openSignup(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/login');
  const signup = page.getByTestId('signup-link');
  await expect(signup).toHaveAttribute('href', '/signup');
  await Promise.all([page.waitForURL(/\/signup$/), signup.click()]);
  await expect(page).toHaveURL(/\/signup$/);
}

test.use({ trace: 'off' });
test.describe('FPAI-3 Customer Signup and Registration', () => {
  test.describe('Isolated signup', () => {
    test('L03-01 AC pending registers, confirms and signs in a new customer', async ({ page, baseURL }) => {
      criterion(test.info(), 'FPAI-3', ['AC pending']);
      test.skip(process.env.FIXPROOF_LOCAL_ISOLATION_VERIFIED !== 'true' ||
        baseURL !== 'http://127.0.0.1:3000' || !process.env.LOCAL_MAIL, 'Requires isolated Mailpit');
      const email = randomUUID() + '@example.com';
      const password = 'Local-Aa!' + randomBytes(12).toString('hex');
      await openSignup(page);
      await page.getByTestId('signup-full-name').fill('Synthetic Registration');
      await page.getByTestId('signup-email').fill(email);
      await page.getByTestId('signup-password').fill(password);
      await page.getByTestId('signup-confirm-password').fill(password);
      await page.getByTestId('signup-terms-checkbox').check();
      const response = page.waitForResponse(r => r.url().endsWith('/api/auth/signup') && r.request().method() === 'POST');
      await page.getByTestId('signup-submit-button').click();
      expect((await response).status()).toBe(202);
      await expect(page.getByText(/check your email for a confirmation link/i)).toBeVisible();
      const { confirmation } = require('../fixtures/mail.cjs');
      let token: string | undefined;
      await expect.poll(async () => Boolean(token = await confirmation(email))).toBe(true);
      const confirmed = await page.request.post('/auth/confirm', {
        headers: { origin: baseURL! }, data: { tokenHash: token }, maxRedirects: 0,
      });
      expect(confirmed.status()).toBe(200);
      await page.context().clearCookies();
      const replay = await page.request.post('/auth/confirm', {
        headers: { origin: baseURL! }, data: { tokenHash: token }, maxRedirects: 0,
      });
      expect(replay.status()).toBe(401);
      expect(await replay.json()).toEqual({ completed: false });
      const auth = new AuthenticationPage(page);
      await auth.open();
      await auth.login(email, password);
      await expect(page).toHaveURL(baseURL + '/');
      await auth.logout();
      await expect(page).toHaveURL(/\/login$/);

      const recover = (data: object) => page.request.post('/api/auth/recovery', {
        headers: { origin: baseURL! }, data, maxRedirects: 0,
      });
      expect((await recover({ action: 'request', email })).status()).toBe(202);
      await expect.poll(async () => Boolean(token = await confirmation(email, true))).toBe(true);
      const replacement = 'Reset-Aa!' + randomBytes(12).toString('hex');
      const reset = { action: 'reset', tokenHash: token, password: replacement, confirmation: replacement };
      expect((await recover(reset)).status()).toBe(200);
      expect((await recover(reset)).status()).toBe(401);
      await auth.login(email, replacement);
      await expect(page).toHaveURL(baseURL + '/');
    });
  });

  test('AC-01 and AC-02 show the signup flow and required controls', async ({ page }) => {
    criterion(test.info(), 'FPAI-3', ['AC-01', 'AC-02']);
    await openSignup(page);

    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    for (const testId of [
      'signup-full-name',
      'signup-email',
      'signup-password',
      'signup-confirm-password',
      'signup-terms-checkbox',
      'signup-submit-button',
      'signup-login-link',
      'signup-password-toggle',
      'signup-confirm-password-toggle',
      'signup-terms-link',
      'signup-privacy-link',
    ]) {
      await expect(page.getByTestId(testId)).toBeVisible();
    }

    await expect(page.getByTestId('signup-submit-button')).toBeDisabled();
    await expect(page.getByText(/At least 12 characters/)).toBeVisible();
  });

  test('AC-04, AC-05, AC-06 and AC-22 validate required fields and password rules', async ({ page }) => {
    criterion(test.info(), 'FPAI-3', [
      'AC-04',
      'AC-05',
      'AC-06',
      'AC-22',
    ]);
    await openSignup(page);

    const fullName = page.getByTestId('signup-full-name');
    const email = page.getByTestId('signup-email');
    const password = page.getByTestId('signup-password');
    const confirmPassword = page.getByTestId('signup-confirm-password');
    const terms = page.getByTestId('signup-terms-checkbox');
    const submit = page.getByTestId('signup-submit-button');

    for (const field of [fullName, email, password, confirmPassword, terms]) {
      await expect(field).toHaveAttribute('required', '');
    }
    await expect(terms).not.toBeChecked();
    await expect(submit).toBeDisabled();

    await email.fill('invalid-address');
    await expect.poll(() =>
      email.evaluate((input: HTMLInputElement) => input.validity.typeMismatch),
    ).toBe(true);
    await email.fill('automation@example.test');

    await password.fill('short');
    await expect(submit).toBeDisabled();
    await expect(page.getByText(/At least 12 characters/)).toBeVisible();

    await password.fill('Strong@Pass123');
    await confirmPassword.fill('Strong@Pass123');
    await expect(page.getByText(/Not met:/)).toHaveCount(0);
    await expect(submit).toBeDisabled();
  });

  test('AC-07 prevents submitting mismatched passwords', async ({ page }) => {
    criterion(test.info(), 'FPAI-3', ['AC-07']);
    await openSignup(page);

    await page.getByTestId('signup-full-name').fill('Automation User');
    await page.getByTestId('signup-email').fill('automation@example.test');
    await page.getByTestId('signup-password').fill('Strong@Pass123');
    await page.getByTestId('signup-confirm-password').fill('Different@Pass123');
    await page.getByTestId('signup-terms-checkbox').check();

    const submissions: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (request.method() === 'POST' && path === '/api/auth/signup') {
        submissions.push(path);
      }
    });

    await page.getByTestId('signup-submit-button').click();
    const mismatch = page.getByTestId('signup-confirm-password-error');
    await expect(mismatch).toBeVisible();
    await expect(mismatch).toHaveText('Passwords do not match.');
    // Keyboard submission must enforce the same mismatch check.
    await page.getByTestId('signup-confirm-password').fill('Another@Pass123');
    await page.getByTestId('signup-confirm-password').press('Enter');
    await expect(mismatch).toBeVisible();
    await expect(mismatch).toHaveText('Passwords do not match.');
    await expect(page).toHaveURL(/\/signup$/);
    await expect(page.getByTestId('signup-error-message')).toHaveCount(0);
    expect(submissions).toEqual([]);
  });

  test('AC-09 requires legal acceptance before enabling registration', async ({ page }) => {
    criterion(test.info(), 'FPAI-3', ['AC-09']);
    await openSignup(page);

    const submit = page.getByTestId('signup-submit-button');
    const terms = page.getByTestId('signup-terms-checkbox');
    await page.getByTestId('signup-full-name').fill('Automation User');
    await page.getByTestId('signup-email').fill('automation@example.test');
    await page.getByTestId('signup-password').fill('Strong@Pass123');
    await page.getByTestId('signup-confirm-password').fill('Strong@Pass123');
    await expect(terms).not.toBeChecked();
    await expect(submit).toBeDisabled();
    await terms.check();
    await expect(submit).toBeEnabled();
    await terms.uncheck();
    await expect(submit).toBeDisabled();
  });

  test('AC-10 and AC-11 link to the legal documents', async ({ page }) => {
    criterion(test.info(), 'FPAI-3', ['AC-10', 'AC-11']);
    await openSignup(page);
    await expect(page.getByTestId('signup-terms-link')).toHaveAttribute('href', '/terms');
    await expect(page.getByTestId('signup-privacy-link')).toHaveAttribute('href', '/privacy');
  });

  test('AC-13 returns to the login page', async ({ page }) => {
    criterion(test.info(), 'FPAI-3', ['AC-13']);
    await openSignup(page);

    await page.getByTestId('signup-login-link').click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });

  for (const document of [
    { title: 'Terms and Conditions', testId: 'signup-terms-link', path: /\/terms$/ },
    { title: 'Privacy Policy', testId: 'signup-privacy-link', path: /\/privacy$/ },
  ]) {
    test(`AC-10 and AC-11 open ${document.title} and preserve form progress`, async ({ page }) => {
      criterion(test.info(), 'FPAI-3', ['AC-10', 'AC-11']);
      await openSignup(page);
      const formValues = {
        'signup-full-name': 'Automation User',
        'signup-email': 'automation@example.test',
        'signup-password': 'Strong@Pass123',
        'signup-confirm-password': 'Strong@Pass123',
      };
      for (const [testId, value] of Object.entries(formValues)) {
        await page.getByTestId(testId).fill(value);
      }
      const consent = page.getByTestId('signup-terms-checkbox');
      await consent.check();

      const [popup] = await Promise.all([
        page.waitForEvent('popup'),
        page.getByTestId(document.testId).click(),
      ]);
      await expect(popup).toHaveURL(document.path);
      await expect(popup.getByRole('heading', { name: document.title, exact: true })).toBeVisible();
      await expect(popup.getByText(/^Version\s/i)).toBeVisible();
      const returnLink = popup.getByRole('link', { name: 'Back to sign in', exact: true });
      await expect(returnLink).toBeVisible();
      await expect(returnLink).toHaveAttribute('href', '/login');
      await returnLink.click();
      await expect(popup).toHaveURL(/\/login$/);
      await expect(popup.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
      await popup.close();

      await expect(page).toHaveURL(/\/signup$/);
      for (const [testId, value] of Object.entries(formValues)) {
        await expect(page.getByTestId(testId)).toHaveValue(value);
      }
      await expect(consent).toBeChecked();
    });
  }

  test('AC-08 keeps both passwords masked until their visibility controls are used', async ({ page }) => {
    criterion(test.info(), 'FPAI-3', ['AC-08']);
    await openSignup(page);

    const password = page.getByTestId('signup-password');
    const confirmation = page.getByTestId('signup-confirm-password');
    await password.fill('Strong@Pass123');
    await confirmation.fill('Strong@Pass123');
    await expect(password).toHaveAttribute('type', 'password');
    await expect(confirmation).toHaveAttribute('type', 'password');

    await page.getByTestId('signup-password-toggle').click();
    await page.getByTestId('signup-confirm-password-toggle').click();
    await expect(password).toHaveAttribute('type', 'text');
    await expect(confirmation).toHaveAttribute('type', 'text');
  });
});
