import dotenv from 'dotenv';
import path from 'path';
import { defineConfig, devices } from '@playwright/test';

dotenv.config({ path: path.resolve(__dirname, '.env.local') });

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
      testMatch: /0[2-5]-.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        storageState: './e2e/.auth/smoke-user.json',
      },
    },
    {
      name: 'isolation-chromium',
      dependencies: ['setup'],
      testMatch: /06-tenant-isolation/,
      use: {
        ...devices['Desktop Chrome'],
        trace: 'on',
      },
    },
    {
      name: 'isolation-webkit',
      dependencies: ['setup'],
      testMatch: /06-tenant-isolation/,
      use: {
        ...devices['Desktop Safari'],
        trace: 'on',
      },
    },
    {
      name: 'isolation-firefox',
      dependencies: ['setup'],
      testMatch: /06-tenant-isolation/,
      use: {
        ...devices['Desktop Firefox'],
        trace: 'on',
      },
    },
    {
      name: 'teardown',
      dependencies: ['unauth', 'smoke', 'isolation-chromium'],
      testMatch: /global-teardown\.ts/,
      use: {
        storageState: './e2e/.auth/smoke-user.json',
      },
    },
  ],
});
