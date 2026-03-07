import { test as setup } from '@playwright/test';
import { setupTenantSessions } from './helpers/tenant-auth';

setup('authenticate smoke test user', async ({ page }) => {
  await page.goto('/login');

  await page.fill('input#email', process.env.SMOKE_TEST_EMAIL!);
  await page.fill('input#password', process.env.SMOKE_TEST_PASSWORD!);
  await page.click('button[type="submit"]');

  // Wait for successful redirect to dashboard
  await page.waitForURL('**/dashboard', { timeout: 15_000 });

  // Save auth state for all subsequent tests
  await page.context().storageState({ path: './e2e/.auth/smoke-user.json' });
});

setup('generate tenant isolation sessions', async () => {
  const tenants = await setupTenantSessions();
  console.log(`[Tenant Isolation] Tenant A: ${tenants.tenantA.email} (org: ${tenants.tenantA.orgName})`);
  console.log(`[Tenant Isolation] Tenant B: ${tenants.tenantB.email} (org: ${tenants.tenantB.orgName})`);

  // Write tenant info to a file so tests can read org details
  const fs = await import('fs');
  const path = await import('path');
  fs.writeFileSync(
    path.resolve(__dirname, '.auth/tenant-info.json'),
    JSON.stringify(tenants, null, 2),
  );
});
