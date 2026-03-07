/**
 * API Tests: POST /api/team
 *
 * Tests the team invite/add flow:
 * - Validation (missing email, invalid role)
 * - Limit enforcement
 * - Invite new user via magic link
 * - Direct add existing user
 * - Already-a-member 409
 * - Invite failure handling
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockRequireRole = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

const mockCheckLimit = vi.fn();
vi.mock('@/lib/check-limit', () => ({
  checkLimit: (...args: unknown[]) => mockCheckLimit(...args),
}));

vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn(),
}));

const mockListUsers = vi.fn();
const mockInviteUserByEmail = vi.fn();
const mockMaybeSingle = vi.fn();
const mockFromSelect = vi.fn();
const mockInsert = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => ({
      select: (...args: unknown[]) => {
        mockFromSelect(...args);
        return {
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: mockMaybeSingle,
            }),
          }),
        };
      },
      insert: (...args: unknown[]) => mockInsert(...args),
    })),
  })),
  supabaseAdmin: vi.fn(() => ({
    auth: {
      admin: {
        listUsers: mockListUsers,
        inviteUserByEmail: mockInviteUserByEmail,
      },
    },
  })),
}));

import { POST } from '@/app/api/team/route';

const validSession = { userId: 'owner-1', orgId: 'org-1', role: 'owner' };

function makePostRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/team', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/team', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireRole.mockResolvedValue(validSession);
    mockCheckLimit.mockResolvedValue({ allowed: true, current: 1, max: 5 });
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });
  });

  test('returns 400 when email is missing', async () => {
    const res = await POST(makePostRequest({ role: 'member' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/[Ee]mail.*required/);
  });

  test('returns 400 when role is invalid', async () => {
    const res = await POST(makePostRequest({ email: 'test@example.com', role: 'superadmin' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/[Ii]nvalid role/);
  });

  test('returns 403 when member limit is reached', async () => {
    mockCheckLimit.mockResolvedValue({ allowed: false, current: 5, max: 5 });

    const res = await POST(makePostRequest({ email: 'test@example.com', role: 'member' }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe('limit_reached');
    expect(body.current).toBe(5);
    expect(body.max).toBe(5);
  });

  test('invites new user via magic link when user does not exist', async () => {
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });
    mockInviteUserByEmail.mockResolvedValue({ error: null });

    const res = await POST(makePostRequest({ email: 'new@example.com', role: 'member' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.invited).toBe(true);

    expect(mockInviteUserByEmail).toHaveBeenCalledWith('new@example.com', expect.objectContaining({
      data: expect.objectContaining({
        invited_to_org_id: 'org-1',
        invited_with_role: 'member',
        invited_by_user_id: 'owner-1',
      }),
    }));
  });

  test('returns 500 when invite fails', async () => {
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });
    mockInviteUserByEmail.mockResolvedValue({ error: { message: 'Email service down' } });

    const res = await POST(makePostRequest({ email: 'new@example.com', role: 'admin' }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe('Email service down');
  });

  test('directly adds existing user to org', async () => {
    mockListUsers.mockResolvedValue({
      data: { users: [{ id: 'existing-1', email: 'existing@example.com' }] },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockInsert.mockResolvedValue({ error: null });

    const res = await POST(makePostRequest({ email: 'existing@example.com', role: 'viewer' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.invited).toBe(false);
    expect(mockInviteUserByEmail).not.toHaveBeenCalled();
  });

  test('returns 409 when user is already a member', async () => {
    mockListUsers.mockResolvedValue({
      data: { users: [{ id: 'existing-1', email: 'member@example.com' }] },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({ data: { id: 'membership-1' }, error: null });

    const res = await POST(makePostRequest({ email: 'member@example.com', role: 'member' }));
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toMatch(/already a member/);
  });
});
