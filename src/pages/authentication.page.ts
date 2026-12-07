import { type Locator, type Page, expect } from '@playwright/test';
import { BasePage } from './base.page';

export class AuthenticationPage extends BasePage {
  readonly email: Locator;
  readonly password: Locator;
  readonly signIn: Locator;
  readonly showPassword: Locator;

  constructor(page: Page) {
    super(page);
    this.email = page.getByRole('textbox', { name: 'Email address' });
    this.password = page.locator('input[type="password"]');
    this.signIn = page.getByRole('button', { name: 'Sign in' });
    this.showPassword = page.getByRole('button', { name: 'Show' });
  }

  async open(): Promise<void> {
    await this.page.goto('/login');
  }

  async expectLoginControls(): Promise<void> {
    await expect(this.email).toBeVisible();
    await expect(this.password).toBeVisible();
    await expect(this.signIn).toBeVisible();
  }

  async login(email: string, password: string): Promise<void> {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.signIn.click();
  }

  async logout(): Promise<void> {
    await this.page
      .getByRole('button', { name: 'Toggle account details' })
      .click();
    const signOut = this.page.getByRole('button', { name: /sign out|logout|log out/i });
    await Promise.all([
      this.page.waitForEvent('dialog', { predicate: (dialog) => dialog.type() === 'confirm' })
        .then((dialog) => dialog.accept()),
      signOut.click(),
    ]);
  }
}
