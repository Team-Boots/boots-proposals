import { type Page, expect } from '@playwright/test';

export class OnboardingPage {
  constructor(private page: Page) {}

  readonly skipButton = this.page.getByText('Skip for now');

  async goto() {
    await this.page.goto('/onboarding');
  }

  async skipOnboarding() {
    await this.skipButton.click({ timeout: 10_000 });
    await this.page.waitForURL('**/proposals/new', { timeout: 10_000 });
  }

  async expectOnPage() {
    await expect(this.page).toHaveURL(/\/onboarding/);
  }
}
