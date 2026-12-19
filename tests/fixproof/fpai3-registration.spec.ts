import { expect, test } from '@playwright/test';
import { criterion } from '../fixtures/fixproof-reports';

async function openSignup(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/login');
  await page.getByTestId('signup-link').click();
  await expect(page).toHaveURL(/\/signup$/);
}

test.describe('FPAI-3 Customer Signup and Registration', () => {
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
      const returnLink = popup.getByRole('link', { name: 'Back to registration' });
      await expect(returnLink).toBeVisible();
      await expect(returnLink).toHaveAttribute('href', '/signup');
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
