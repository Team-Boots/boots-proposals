import { type Page, expect } from '@playwright/test';

type SettingsTab = 'billing' | 'branding';

export class SettingsPage {
  constructor(private page: Page) {}

  async goto(tab?: SettingsTab) {
    const path = tab ? `/settings/${tab}` : '/settings';
    await this.page.goto(path);
  }

  async expectLoaded(tab?: SettingsTab) {
    const pattern = tab ? new RegExp(`/settings/${tab}`) : /\/settings/;
    await expect(this.page).toHaveURL(pattern);
    await expect(this.page.locator('body')).not.toContainText('Application error');
  }
}
