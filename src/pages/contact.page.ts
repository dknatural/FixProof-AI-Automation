import { expect } from '@playwright/test';
import { BasePage } from './base.page';

export class ContactPage extends BasePage {
  async checkChannel(name: string, address: string) {
    const trigger = this.page.getByRole('button', { name, exact: true });
    await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    await trigger.press('Enter');
    const dialog = this.page.getByRole('dialog', { name, exact: true });
    await this.expectVisible(dialog);
    await expect(dialog).toHaveAccessibleDescription(/.+/);
    await expect(dialog.getByText(address, { exact: true })).toBeInViewport({ ratio: 1 });
    const copy = dialog.getByRole('button', { name: 'Copy Email Address' });
    await expect(copy).toBeEnabled();
    await this.page.context().grantPermissions(['clipboard-read', 'clipboard-write'], {
      origin: new URL(this.page.url()).origin,
    });
    await copy.press('Enter');
    await expect(dialog.getByRole('status')).toHaveText('Email address copied.');
    expect(await this.page.evaluate(() => navigator.clipboard.readText())).toBe(address);
    await this.page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
}
