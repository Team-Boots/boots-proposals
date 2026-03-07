/**
 * API Tests: /api/team POST
 *
 * Tests the team invite/add endpoint covering both new users (invite) and
 * existing users (direct add).
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// ── Mocks ──────────────────────────────────────────────────────────────
const mockRequireRole = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireRole: (..._roles: string[]) => mockRequireRole(),
}));

const mockCheckLimit = vi.fn();
vi.mock('@/lib/check-limit', () => ({
  checkLimit: (...args: unknown[]) => mockCheckLimit(...args),
}));

const mockWriteAuditLog = vi.fn();
vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: (...args: unknown[]) => mockWriteAuditLog(...args),
}));

// Admin client mocks
const mockListUsers = vi.fn();
const mockInviteUserByEmail = vi.fn();
const mockAdminFrom = vi.fn();

// Server client mocks
const mockServerFrom = vi.fn();

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => ({
    auth: {
      admin: {
        listUsers: mockListUsers,
        inviteUserByEmail: mockInviteUserByEmail,
      },
    },
    from: mockAdminFrom,
  })),
  createSupabaseServer: vi.fn(async () => ({
    from: mockServerFrom,
  })),
}));

import type { NextRequest } from 'next/server';
import { POST } from '@/app/api/team/route';

const ctx = { userId: 'admin-1', orgId: 'org-1', role: 'owner' as const };

function makeRequest(body: Record<string, unknown>) {
  return new Request('http://localhost/api/team', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

describe('POST /api/team', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
    mockRequireRole.mockResolvedValue(ctx);
    mockCheckLimit.mockResolvedValue({ allowed: true, current: 1, max: 5 });
    mockWriteAuditLog.mockResolvedValue(undefined);
  });

  test('returns 400 if email or role is missing', async () => {
    const res = await POST(makeRequest({ role: 'member' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/required/i);
  });

  test('returns 400 for invalid role', async () => {
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });
    const res = await POST(makeRequest({ email: 'test@example.com', role: 'superuser' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/invalid role/i);
  });

  test('returns 403 and limit info when member limit is reached', async () => {
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });
    mockCheckLimit.mockResolvedValue({ allowed: false, current: 5, max: 5 });

    const res = await POST(makeRequest({ email: 'new@example.com', role: 'member' }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe('limit_reached');
    expect(body.limit).toBe('members');
  });

  test('sends invite via inviteUserByEmail when user does not exist', async () => {
    // No existing users
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });
    mockInviteUserByEmail.mockResolvedValue({ data: { user: { id: 'new-u' } }, error: null });

    const res = await POST(makeRequest({ email: 'new@example.com', role: 'member' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.invited).toBe(true);

    expect(mockInviteUserByEmail).toHaveBeenCalledWith(
      'new@example.com',
      expect.objectContaining({
        redirectTo: expect.stringContaining('/auth/callback'),
        data: expect.objectContaining({
          invited_to_org_id: 'org-1',
          invited_with_role: 'member',
          invited_by_user_id: 'admin-1',
        }),
      }),
    );

    // Audit log should record the invite
    expect(mockWriteAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'team.member_invited',
        metadata: expect.objectContaining({ email: 'new@example.com', role: 'member' }),
      }),
    );
  });

  test('returns 500 when inviteUserByEmail fails', async () => {
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });
    mockInviteUserByEmail.mockResolvedValue({ data: null, error: { message: 'SMTP error' } });

    const res = await POST(makeRequest({ email: 'new@example.com', role: 'member' }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/SMTP error/);
  });

  test('adds existing user directly without sending invite', async () => {
    const existingUser = { id: 'user-2', email: 'existing@example.com' };
    mockListUsers.mockResolvedValue({ data: { users: [existingUser] }, error: null });

    // Not yet a member
    const maybeSingleChain = { maybeSingle: vi.fn().mockResolvedValue({ data: null }) };
    const eqChain2 = { eq: vi.fn().mockReturnValue(maybeSingleChain) };
    const eqChain1 = { eq: vi.fn().mockReturnValue(eqChain2) };
    const selectChain = { select: vi.fn().mockReturnValue(eqChain1) };

    const insertChain = { insert: vi.fn().mockResolvedValue({ error: null }) };
    mockServerFrom
      .mockReturnValueOnce(selectChain)    // select existing membership
      .mockReturnValueOnce(insertChain);   // insert new member

    const res = await POST(makeRequest({ email: 'existing@example.com', role: 'admin' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.invited).toBe(false);

    // Should NOT have called inviteUserByEmail
    expect(mockInviteUserByEmail).not.toHaveBeenCalled();

    // Audit log should record direct add
    expect(mockWriteAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'team.member_added' }),
    );
  });

  test('returns 409 when user is already a member', async () => {
    const existingUser = { id: 'user-2', email: 'already@example.com' };
    mockListUsers.mockResolvedValue({ data: { users: [existingUser] }, error: null });

    const maybeSingleChain = { maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'mem-1' } }) };
    const eqChain2 = { eq: vi.fn().mockReturnValue(maybeSingleChain) };
    const eqChain1 = { eq: vi.fn().mockReturnValue(eqChain2) };
    const selectChain = { select: vi.fn().mockReturnValue(eqChain1) };
    mockServerFrom.mockReturnValueOnce(selectChain);

    const res = await POST(makeRequest({ email: 'already@example.com', role: 'member' }));
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toMatch(/already a member/i);
  });
});
