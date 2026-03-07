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

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    auth: {
      exchangeCodeForSession: mockExchangeCode,
      signOut: mockSignOut,
    },
  })),
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn(() => ({
      select: (...args: unknown[]) => {
        mockAdminSelect(...args);
        return {
          eq: (...eqArgs: unknown[]) => {
            mockAdminEq(...eqArgs);
            return {
              limit: (...limitArgs: unknown[]) => {
                mockAdminLimit(...limitArgs);
                return { maybeSingle: mockAdminMaybeSingle };
              },
              maybeSingle: mockAdminMaybeSingle,
            };
          },
        };
      },
    })),
  })),
}));

import type { NextRequest } from 'next/server';
import { GET } from '@/app/auth/callback/route';

describe('GET /auth/callback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  test('invited user (has invited_to_org_id metadata) redirects to /dashboard without sign-out', async () => {
    mockExchangeCode.mockResolvedValue({
      data: {
        user: {
          id: 'invited-user-1',
          app_metadata: { provider: 'email' },
          user_metadata: { invited_to_org_id: 'org-abc', invited_with_role: 'member' },
        },
      },
      error: null,
    });

    const url = 'http://localhost:3000/auth/callback?code=invite-code';
    const request = new Request(url);
    const res = await GET(request as unknown as NextRequest);

    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toContain('/dashboard');
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  test('invited user with failed code exchange redirects to /login', async () => {
    mockExchangeCode.mockResolvedValue({
      data: { user: null },
      error: { message: 'Code expired' },
    });

    const url = 'http://localhost:3000/auth/callback?code=expired-invite';
    const request = new Request(url);
    const res = await GET(request as unknown as NextRequest);

    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toContain('/login');
    expect(res.headers.get('Location')).not.toContain('/dashboard');
  });
});
