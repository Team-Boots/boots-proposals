/**
 * API Route Tests: POST /api/auth (login) + POST /api/auth/forgot-password
 *
 * Tests login credentials handling and password reset flow.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock audit log (must be before route imports)
vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

// Mock Supabase
const mockSignIn = vi.fn();
const mockResetPassword = vi.fn();
const mockFrom = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    auth: {
      signInWithPassword: mockSignIn,
      resetPasswordForEmail: mockResetPassword,
    },
    from: mockFrom,
  })),
}));

import { POST as loginPOST } from '@/app/api/auth/route';
import { POST as resetPOST } from '@/app/api/auth/forgot-password/route';

function makeLoginRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makeResetRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('Auth: Login + Password Reset', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('valid credentials return 200 with user data', async () => {
    mockSignIn.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'test@example.com' } },
      error: null,
    });
    // Mock profiles query for audit log org lookup
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: { active_org_id: 'org-1' }, error: null }),
        }),
      }),
    });
    const res = await loginPOST(
      makeLoginRequest({ email: 'test@example.com', password: 'pass1234' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.user.email).toBe('test@example.com');
  });

  test('invalid credentials return 401', async () => {
    mockSignIn.mockResolvedValue({
      data: { user: null },
      error: { message: 'Invalid login credentials' },
    });
    const res = await loginPOST(
      makeLoginRequest({ email: 'test@example.com', password: 'wrong' }),
    );
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toMatch(/[Ii]nvalid/);
  });

  test('password reset with valid email returns 200', async () => {
    mockResetPassword.mockResolvedValue({ data: {}, error: null });
    const res = await resetPOST(
      makeResetRequest({ email: 'user@example.com' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });

  test('password reset with nonexistent email still returns 200 (no user enumeration)', async () => {
    // Supabase doesn't error for unknown emails on password reset
    mockResetPassword.mockResolvedValue({ data: {}, error: null });
    const res = await resetPOST(
      makeResetRequest({ email: 'nobody@example.com' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });
});
