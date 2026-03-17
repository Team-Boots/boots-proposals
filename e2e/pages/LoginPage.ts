import { type Page, expect } from '@playwright/test';

export class LoginPage {
  constructor(private page: Page) {}

  readonly emailInput = this.page.locator('input#email');
  readonly passwordInput = this.page.locator('input#password');
  readonly submitButton = this.page.locator('button[type="submit"]');

  async goto() {
    await this.page.goto('/login');
  }

  async login(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  async expectOnPage() {
    await expect(this.page).toHaveURL(/\/login/);
  }
}
