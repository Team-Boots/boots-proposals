import { type Page, expect } from '@playwright/test';

export class DashboardPage {
  constructor(private page: Page) {}

  readonly welcomeMessage = this.page.getByRole('heading', { name: /welcome to boots portal/i });
  readonly proposalsTab = this.page.getByRole('button', { name: 'Proposals' });

  async goto() {
    await this.page.goto('/dashboard');
  }

  async expectLoaded() {
    await expect(this.page).toHaveURL(/\/proposals\/new/);
    await expect(this.welcomeMessage).toBeVisible();
  }

  async navigateToProposals() {
    await this.proposalsTab.click();
    await expect(this.page).toHaveURL(/\/proposals/);
  }
}
