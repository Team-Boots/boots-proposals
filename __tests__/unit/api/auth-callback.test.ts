/**
 * API Tests: /auth/callback
 *
 * Tests the email verification, Google OAuth, and team invite callback redirect behavior.
 * Mocks @/lib/supabase createSupabaseServer and supabaseAdmin.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

const mockExchangeCode = vi.fn();
const mockSignOut = vi.fn().mockResolvedValue({ error: null });
const mockAdminSelect = vi.fn();
const mockAdminEq = vi.fn();
const mockAdminLimit = vi.fn();
const mockAdminMaybeSingle = vi.fn();
const mockAdminInsert = vi.fn().mockResolvedValue({ error: null });
const mockAdminUpdate = vi.fn();

// Build a fluent chain for select().eq().maybeSingle()
function buildSelectChain() {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {} as Record<string, ReturnType<typeof vi.fn>>;
  chain.maybeSingle = mockAdminMaybeSingle;
  chain.eq = vi.fn((...args: unknown[]) => {
    mockAdminEq(...args);
    return chain;
  });
  chain.limit = vi.fn((...args: unknown[]) => {
    mockAdminLimit(...args);
    return chain;
  });
  return chain;
}

// Build an update chain that supports .eq()
function buildUpdateChain() {
  const chain = {
    eq: vi.fn().mockResolvedValue({ error: null }),
  };
  mockAdminUpdate.mockReturnValue(chain);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    auth: {
      exchangeCodeForSession: mockExchangeCode,
      signOut: mockSignOut,
    },
  })),
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn((table: string) => {
      const selectChain = buildSelectChain();
      return {
        select: (...args: unknown[]) => {
          mockAdminSelect(table, ...args);
          return selectChain;
        },
        insert: mockAdminInsert,
        update: (...args: unknown[]) => {
          const chain = buildUpdateChain();
          mockAdminUpdate(...args);
          return chain;
        },
      };
    }),
  })),
}));

import type { NextRequest } from 'next/server';
import { GET } from '@/app/auth/callback/route';

describe('GET /auth/callback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: no profile, no existing membership
    mockAdminMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockAdminInsert.mockResolvedValue({ error: null });
  });

  test('valid email code exchanges session, signs out, and redirects to /login?verified=true', async () => {
    mockExchangeCode.mockResolvedValue({
      data: { user: { id: 'u1', app_metadata: { provider: 'email' } } },
      error: null,
    });

    const url = 'http://localhost:3000/auth/callback?code=abc123';
    const request = new Request(url);
    const res = await GET(request as unknown as NextRequest);

    expect(mockExchangeCode).toHaveBeenCalledWith('abc123');
    expect(mockSignOut).toHaveBeenCalled();
    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toContain('/login?verified=true');
  });

  test('missing code redirects to /login without verified param', async () => {
    const url = 'http://localhost:3000/auth/callback';
    const request = new Request(url);
    const res = await GET(request as unknown as NextRequest);

    expect(mockExchangeCode).not.toHaveBeenCalled();
    expect(res.status).toBe(307);
    const location = res.headers.get('Location')!;
    expect(location).toContain('/login');
    expect(location).not.toContain('verified=true');
  });

  test('failed code exchange still redirects to /login without verified', async () => {
    mockExchangeCode.mockResolvedValue({ error: { message: 'Invalid code' } });

    const url = 'http://localhost:3000/auth/callback?code=bad';
    const request = new Request(url);
    const res = await GET(request as unknown as NextRequest);

    expect(res.status).toBe(307);
    const location = res.headers.get('Location')!;
    expect(location).toContain('/login');
    expect(location).not.toContain('verified=true');
  });

  test('Google OAuth returning user (has org membership) redirects to /login?google=returning', async () => {
    mockExchangeCode.mockResolvedValue({
      data: { user: { id: 'google-user-1', app_metadata: { provider: 'google' } } },
      error: null,
    });
    mockAdminMaybeSingle.mockResolvedValue({ data: { id: 'member-1' }, error: null });

    const url = 'http://localhost:3000/auth/callback?code=google-code';
    const request = new Request(url);
    const res = await GET(request as unknown as NextRequest);

    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toContain('/login?google=returning');
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  test('Google OAuth new user (no org membership) redirects to /signup/complete', async () => {
    mockExchangeCode.mockResolvedValue({
      data: { user: { id: 'new-google-user', app_metadata: { provider: 'google' } } },
      error: null,
    });
    mockAdminMaybeSingle.mockResolvedValue({ data: null, error: null });

    const url = 'http://localhost:3000/auth/callback?code=google-code-new';
    const request = new Request(url);
    const res = await GET(request as unknown as NextRequest);

    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toContain('/signup/complete');
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  test('team invite (type=invite) creates profile + org membership and redirects to /dashboard', async () => {
    mockExchangeCode.mockResolvedValue({
      data: {
        user: {
          id: 'invited-user-1',
          email: 'new@example.com',
          app_metadata: { provider: 'email' },
          user_metadata: {
            invited_to_org_id: 'org-123',
            invited_with_role: 'member',
            invited_by_user_id: 'admin-1',
          },
        },
      },
      error: null,
    });
    // No existing profile, no existing membership
    mockAdminMaybeSingle.mockResolvedValue({ data: null, error: null });

    const url = 'http://localhost:3000/auth/callback?code=invite-code&type=invite';
    const request = new Request(url);
    const res = await GET(request as unknown as NextRequest);

    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toContain('/dashboard');
    // Should NOT sign out the user
    expect(mockSignOut).not.toHaveBeenCalled();
    // Should create profile and org membership
    expect(mockAdminInsert).toHaveBeenCalledTimes(2);
  });

  test('team invite with failed code exchange redirects to /login?error=invite_failed', async () => {
    mockExchangeCode.mockResolvedValue({ data: {}, error: { message: 'bad token' } });

    const url = 'http://localhost:3000/auth/callback?code=bad-invite&type=invite';
    const request = new Request(url);
    const res = await GET(request as unknown as NextRequest);

    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toContain('/login?error=invite_failed');
  });

  test('team invite skips org_members insert if user is already a member', async () => {
    mockExchangeCode.mockResolvedValue({
      data: {
        user: {
          id: 'existing-member',
          email: 'already@example.com',
          app_metadata: { provider: 'email' },
          user_metadata: {
            invited_to_org_id: 'org-123',
            invited_with_role: 'admin',
            invited_by_user_id: 'admin-1',
          },
        },
      },
      error: null,
    });
    // Return existing membership on the second maybeSingle call
    // (first call is for profiles lookup → no profile, second is for org_members → found)
    mockAdminMaybeSingle
      .mockResolvedValueOnce({ data: null, error: null })       // profiles lookup
      .mockResolvedValueOnce({ data: { id: 'mem-99' }, error: null }); // org_members lookup

    const url = 'http://localhost:3000/auth/callback?code=invite2&type=invite';
    const request = new Request(url);
    const res = await GET(request as unknown as NextRequest);

    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toContain('/dashboard');
    // Only profile insert should happen, not org_members insert
    expect(mockAdminInsert).toHaveBeenCalledTimes(1);
  });
});
