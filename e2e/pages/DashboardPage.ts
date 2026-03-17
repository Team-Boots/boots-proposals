import { type Page, expect } from '@playwright/test';

export class DashboardPage {
  constructor(private page: Page) {}

  readonly welcomeMessage = this.page.getByText('Welcome back');
  readonly proposalsTab = this.page.getByRole('button', { name: /proposals/i });
  readonly contractsTab = this.page.getByRole('button', { name: /contracts/i });

  async goto() {
    await this.page.goto('/dashboard');
  }

  async expectLoaded() {
    await expect(this.page).toHaveURL(/\/dashboard/);
    await expect(this.welcomeMessage).toBeVisible();
  }

  async navigateToProposals() {
    await this.proposalsTab.click();
    await expect(this.page).toHaveURL(/\/proposals/);
  }

  async navigateToContracts() {
    await this.contractsTab.click();
    await expect(this.page).toHaveURL(/\/contracts/);
  }
}
