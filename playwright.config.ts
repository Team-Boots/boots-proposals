import dotenv from 'dotenv';
import { defineConfig, devices } from '@playwright/test';

dotenv.config({ path: './e2e/.env.test' });

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [['html', { open: 'never' }], ['github']]
    : [['html']],
  timeout: 30_000,
  use: {
    baseURL: process.env.SMOKE_TEST_URL || 'https://boots-proposals.vercel.app',
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
    video: 'on-first-retry',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /global-setup\.ts/,
    },
    {
      name: 'public',
      dependencies: ['setup'],
      testMatch: /public\/\d+-.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        // No storageState — unauthenticated tests
      },
    },
    {
      name: 'unauth',
      dependencies: ['setup'],
      testMatch: /01-auth-redirects/,
      use: {
        ...devices['Desktop Chrome'],
        // No storageState — tests run without auth cookies
      },
    },
    {
      name: 'smoke',
      dependencies: ['setup'],
      testMatch: /smoke\/(?:0[2-9]|10)-.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        storageState: './e2e/.auth/smoke-user.json',
      },
    },
    {
      name: 'logout',
      dependencies: ['smoke'],
      testMatch: /11-logout-clean-state/,
      use: {
        ...devices['Desktop Chrome'],
        storageState: './e2e/.auth/smoke-user.json',
      },
    },
    {
      name: 'teardown',
      dependencies: ['unauth', 'smoke', 'public', 'logout'],
      testMatch: /global-teardown\.ts/,
      use: {
        storageState: './e2e/.auth/smoke-user.json',
      },
    },
  ],
});
