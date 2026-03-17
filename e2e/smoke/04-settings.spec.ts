import { test } from '@playwright/test';
import { SettingsPage } from '../pages/SettingsPage';

test.describe('Settings pages', () => {
  test('settings page loads', async ({ page }) => {
    const settings = new SettingsPage(page);
    await settings.goto();
    await settings.expectLoaded();
  });

  test('billing page loads', async ({ page }) => {
    const settings = new SettingsPage(page);
    await settings.goto('billing');
    await settings.expectLoaded('billing');
  });

  test('branding page loads', async ({ page }) => {
    const settings = new SettingsPage(page);
    await settings.goto('branding');
    await settings.expectLoaded('branding');
  });
});
