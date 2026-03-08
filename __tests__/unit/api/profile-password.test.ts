/**
 * MEDIUM-2: Password Change Requires current_password
 *
 * Tests POST /api/profile/password to verify:
 * - Missing current_password returns 400
 * - Wrong current_password returns 403
 * - Correct current_password + valid new password succeeds
 * - New password too short returns 400
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ────────────────────────────────────────────────────────
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock safeError ───────────────────────────────────────────────────
vi.mock('@/lib/api-error', () => ({
  safeError: () => 'An unexpected error occurred',
}));

// ── Mock Supabase ────────────────────────────────────────────────────
const mockGetUser = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockUpdateUser = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    auth: {
      getUser: () => mockGetUser(),
      signInWithPassword: (creds: unknown) => mockSignInWithPassword(creds),
      updateUser: (update: unknown) => mockUpdateUser(update),
    },
  })),
}));

import { POST } from '@/app/api/profile/password/route';

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/profile/password', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('POST /api/profile/password', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(validSession);
    mockGetUser.mockResolvedValue({ data: { user: { email: 'user@test.com' } } });
  });

  test('returns 400 when current_password is missing', async () => {
    const res = await POST(makeRequest({ password: 'newpassword123' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('Current password');
  });

  test('returns 400 when current_password is empty string', async () => {
    const res = await POST(makeRequest({ current_password: '', password: 'newpassword123' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('Current password');
  });

  test('returns 400 when new password is too short (< 8 chars)', async () => {
    const res = await POST(makeRequest({ current_password: 'oldpass123', password: 'short' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('8 characters');
  });

  test('returns 403 when current_password is wrong', async () => {
    mockSignInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } });

    const res = await POST(makeRequest({
      current_password: 'wrong-password',
      password: 'newpassword123',
    }));

    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toContain('incorrect');
  });

  test('returns 200 when current password is correct and new password is valid', async () => {
    mockSignInWithPassword.mockResolvedValue({ error: null });
    mockUpdateUser.mockResolvedValue({ error: null });

    const res = await POST(makeRequest({
      current_password: 'correct-old-password',
      password: 'brand-new-password-123',
    }));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });

  test('verifies current password by calling signInWithPassword with user email', async () => {
    mockSignInWithPassword.mockResolvedValue({ error: null });
    mockUpdateUser.mockResolvedValue({ error: null });

    await POST(makeRequest({
      current_password: 'mypass',
      password: 'newpassword123',
    }));

    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: 'user@test.com',
      password: 'mypass',
    });
  });

  test('calls updateUser with the new password', async () => {
    mockSignInWithPassword.mockResolvedValue({ error: null });
    mockUpdateUser.mockResolvedValue({ error: null });

    await POST(makeRequest({
      current_password: 'oldpass',
      password: 'the-new-password',
    }));

    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'the-new-password' });
  });

  test('returns 400 when user email cannot be retrieved', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });

    const res = await POST(makeRequest({
      current_password: 'oldpass',
      password: 'newpassword123',
    }));

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('verify identity');
  });

  test('returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );

    const res = await POST(makeRequest({
      current_password: 'oldpass',
      password: 'newpassword123',
    }));

    expect(res.status).toBe(401);
  });
});
