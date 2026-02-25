/**
 * API Tests: /auth/callback
 *
 * Tests the email verification callback redirect behavior.
 * Mocks @/lib/supabase createSupabaseServer for auth code exchange.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

const mockExchangeCode = vi.fn();

const mockSignOut = vi.fn().mockResolvedValue({ error: null });

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    auth: {
      exchangeCodeForSession: mockExchangeCode,
      signOut: mockSignOut,
    },
  })),
}));

import { GET } from '@/app/auth/callback/route';

describe('GET /auth/callback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('valid code exchanges session, signs out, and redirects to /login?verified=true', async () => {
    mockExchangeCode.mockResolvedValue({
      data: { user: { id: 'u1', app_metadata: { provider: 'email' } } },
      error: null,
    });

    const url = 'http://localhost:3000/auth/callback?code=abc123';
    const request = new Request(url);
    const res = await GET(request as Request);

    expect(mockExchangeCode).toHaveBeenCalledWith('abc123');
    expect(mockSignOut).toHaveBeenCalled();
    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toContain('/login?verified=true');
  });

  test('missing code redirects to /login without verified param', async () => {
    const url = 'http://localhost:3000/auth/callback';
    const request = new Request(url);
    const res = await GET(request as Request);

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
    const res = await GET(request as Request);

    expect(res.status).toBe(307);
    const location = res.headers.get('Location')!;
    expect(location).toContain('/login');
    expect(location).not.toContain('verified=true');
  });
});
