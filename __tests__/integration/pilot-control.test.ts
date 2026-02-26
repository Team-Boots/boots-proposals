/**
 * Integration Tests: Pilot Control Center
 *
 * INTEGRATION TEST: Requires real Supabase credentials.
 * Can race with production worker.
 *
 * Tests the is_test column on organizations and launch_limit in system_settings
 * against the real database to verify the migration (023_pilot_control.sql)
 * applied correctly and the signup count logic works end-to-end.
 *
 * Requirements:
 * - Migration 023 must be applied (adds is_test column + launch_limit setting)
 * - Real Supabase credentials in .env.local
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import {
  createTestOrgWithClient,
  getAdminClient,
  type TestOrgContext,
} from '../helpers/supabase-test-client';

const SKIP_INTEGRATION = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY;

describe.skipIf(SKIP_INTEGRATION)('Pilot Control — Integration', () => {
  let testOrgA: TestOrgContext;
  let testOrgB: TestOrgContext;
  const admin = SKIP_INTEGRATION ? (null as never) : getAdminClient();

  // Save original launch_limit so we can restore it after tests
  let originalLaunchLimit: { limit: number } | null = null;

  beforeAll(async () => {
    testOrgA = await createTestOrgWithClient('Pilot Test Org A');
    testOrgB = await createTestOrgWithClient('Pilot Test Org B');

    // Save original launch_limit
    const { data } = await admin
      .from('system_settings')
      .select('value')
      .eq('key', 'launch_limit')
      .single();
    originalLaunchLimit = data?.value ?? null;
  }, 60000);

  afterAll(async () => {
    // Restore original launch_limit
    if (originalLaunchLimit) {
      await admin
        .from('system_settings')
        .upsert({ key: 'launch_limit', value: originalLaunchLimit });
    }

    // Unmark test orgs before cleanup (in case is_test was set)
    await admin
      .from('organizations')
      .update({ is_test: false })
      .eq('id', testOrgA.orgId);
    await admin
      .from('organizations')
      .update({ is_test: false })
      .eq('id', testOrgB.orgId);

    await testOrgA?.cleanup();
    await testOrgB?.cleanup();
  }, 30000);

  // ── is_test column tests ────────────────────────────────────────────

  test('new orgs default to is_test = false', async () => {
    const { data } = await admin
      .from('organizations')
      .select('is_test')
      .eq('id', testOrgA.orgId)
      .single();

    expect(data).toBeDefined();
    expect(data!.is_test).toBe(false);
  });

  test('can set is_test = true on an org', async () => {
    const { error } = await admin
      .from('organizations')
      .update({ is_test: true })
      .eq('id', testOrgB.orgId);

    expect(error).toBeNull();

    const { data } = await admin
      .from('organizations')
      .select('is_test')
      .eq('id', testOrgB.orgId)
      .single();

    expect(data!.is_test).toBe(true);
  });

  test('signup count excludes is_test orgs', async () => {
    // Mark org B as test
    await admin
      .from('organizations')
      .update({ is_test: true })
      .eq('id', testOrgB.orgId);

    // Count all orgs
    const { count: totalCount } = await admin
      .from('organizations')
      .select('*', { count: 'exact', head: true });

    // Count non-test orgs only
    const { count: realCount } = await admin
      .from('organizations')
      .select('*', { count: 'exact', head: true })
      .eq('is_test', false);

    expect(totalCount).toBeDefined();
    expect(realCount).toBeDefined();
    // Real count should be less than total (at least org B is marked test)
    expect(realCount!).toBeLessThan(totalCount!);
  });

  test('can toggle is_test back to false', async () => {
    await admin
      .from('organizations')
      .update({ is_test: false })
      .eq('id', testOrgB.orgId);

    const { data } = await admin
      .from('organizations')
      .select('is_test')
      .eq('id', testOrgB.orgId)
      .single();

    expect(data!.is_test).toBe(false);
  });

  // ── launch_limit tests ──────────────────────────────────────────────

  test('launch_limit row exists in system_settings', async () => {
    const { data, error } = await admin
      .from('system_settings')
      .select('key, value')
      .eq('key', 'launch_limit')
      .single();

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.key).toBe('launch_limit');
    expect(data!.value).toHaveProperty('limit');
    expect(typeof data!.value.limit).toBe('number');
  });

  test('can update launch_limit value', async () => {
    const newLimit = 99;

    const { error: updateError } = await admin
      .from('system_settings')
      .update({ value: { limit: newLimit } })
      .eq('key', 'launch_limit');

    expect(updateError).toBeNull();

    const { data } = await admin
      .from('system_settings')
      .select('value')
      .eq('key', 'launch_limit')
      .single();

    expect(data!.value.limit).toBe(newLimit);
  });

  test('launch_limit persists after re-read', async () => {
    const testLimit = 42;

    await admin
      .from('system_settings')
      .update({ value: { limit: testLimit } })
      .eq('key', 'launch_limit');

    // Re-read
    const { data } = await admin
      .from('system_settings')
      .select('value')
      .eq('key', 'launch_limit')
      .single();

    expect(data!.value.limit).toBe(testLimit);
  });
});
