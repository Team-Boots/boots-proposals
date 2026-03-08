/**
 * LOW-3: supabaseAdmin() Guard
 *
 * Verifies that supabaseAdmin() throws when SUPABASE_SERVICE_ROLE_KEY is not set.
 * This is a safety guard preventing accidental use without proper configuration.
 */

import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock the Supabase JS client to avoid actual connections
vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({ from: vi.fn() })),
}));

// Mock the SSR module
vi.mock('@supabase/ssr', () => ({
  createBrowserClient: vi.fn(() => ({ from: vi.fn() })),
  createServerClient: vi.fn(() => ({ from: vi.fn() })),
}));

describe('supabaseAdmin()', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    // Ensure required base env vars are set
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.resetModules();
  });

  test('throws when SUPABASE_SERVICE_ROLE_KEY is not set', async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    // Re-import to get fresh module with updated env
    const { supabaseAdmin } = await import('@/lib/supabase');

    expect(() => supabaseAdmin()).toThrow('SUPABASE_SERVICE_ROLE_KEY is not set');
  });

  test('does not throw when SUPABASE_SERVICE_ROLE_KEY is set', async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

    const { supabaseAdmin } = await import('@/lib/supabase');

    expect(() => supabaseAdmin()).not.toThrow();
  });
});
