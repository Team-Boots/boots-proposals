/**
 * API Route Tests: POST /api/auth/signup
 *
 * Tests validation, Supabase auth integration, invite code gating, and error mapping.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock Supabase
const mockSignUp = vi.fn();
const mockClaimSingle = vi.fn();

// The actual route does: admin.from('invite_codes').update({...}).eq('code', ...).is('used_at', null).select('id, expires_at').single()
// Then for backfill/release: admin.from('invite_codes').update({...}).eq('id', ...)
function createAdminChain() {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.single = mockClaimSingle;
  chain.select = vi.fn().mockReturnValue(chain);
  chain.is = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.update = vi.fn().mockReturnValue(chain);
  return chain;
}

const mockAdminChain = createAdminChain();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    auth: { signUp: mockSignUp },
  })),
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn(() => mockAdminChain),
  })),
}));

import { POST } from '@/app/api/auth/signup/route';

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Helper: set up mockClaimSingle to return a valid claimed invite code */
function mockValidInviteCode() {
  mockClaimSingle.mockResolvedValue({
    data: { id: 'code-1', expires_at: null },
    error: null,
  });
}

describe('POST /api/auth/signup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // --- Existing tests (updated with inviteCode) ---

  test('valid signup returns 200 and creates user', async () => {
    mockValidInviteCode();
    mockSignUp.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'test@example.com' } },
      error: null,
    });
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
        orgName: 'Test Co',
        inviteCode: 'BOOTS-PILOT-001',
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.user.email).toBe('test@example.com');
    expect(mockSignUp).toHaveBeenCalledOnce();
  });

  test('missing email returns 422', async () => {
    const res = await POST(
      makeRequest({ password: 'securepass123', fullName: 'Test', inviteCode: 'BOOTS-PILOT-001' }),
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/[Ee]mail/);
  });

  test('weak password (< 8 chars) returns 422', async () => {
    const res = await POST(
      makeRequest({ email: 'test@example.com', password: 'short', inviteCode: 'BOOTS-PILOT-001' }),
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/8 characters/);
  });

  test('existing email returns 409', async () => {
    mockValidInviteCode();
    mockSignUp.mockResolvedValue({
      data: { user: null },
      error: { message: 'User already registered' },
    });
    const res = await POST(
      makeRequest({
        email: 'existing@example.com',
        password: 'securepass123',
        fullName: 'Test',
        inviteCode: 'BOOTS-PILOT-001',
      }),
    );
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toMatch(/already exists/i);
  });

  test('plan query param passes correct plan to user_metadata', async () => {
    mockValidInviteCode();
    mockSignUp.mockResolvedValue({
      data: { user: { id: 'user-2', email: 'plan@example.com' } },
      error: null,
    });
    await POST(
      makeRequest({
        email: 'plan@example.com',
        password: 'securepass123',
        fullName: 'Plan User',
        orgName: 'Plan Co',
        plan: 'starter',
        inviteCode: 'BOOTS-PILOT-001',
      }),
    );
    expect(mockSignUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          data: expect.objectContaining({ plan: 'starter' }),
        }),
      }),
    );
  });

  // --- Invite code tests ---

  test('missing invite code returns 422', async () => {
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
      }),
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/invite code/i);
  });

  test('invalid invite code format returns 422', async () => {
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
        inviteCode: 'DROP TABLE users;',
      }),
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/invite code/i);
  });

  test('nonexistent invite code returns 403', async () => {
    mockClaimSingle.mockResolvedValue({ data: null, error: { message: 'No rows found' } });
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
        inviteCode: 'FAKE-CODE-999',
      }),
    );
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toMatch(/invalid or expired/i);
  });

  test('expired invite code returns 403', async () => {
    mockClaimSingle.mockResolvedValue({
      data: { id: 'code-2', expires_at: '2025-01-01T00:00:00Z' },
      error: null,
    });
    const res = await POST(
      makeRequest({
        email: 'test@example.com',
        password: 'securepass123',
        fullName: 'Test User',
        inviteCode: 'BOOTS-PILOT-002',
      }),
    );
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toMatch(/invalid or expired/i);
  });

  test('valid invite code allows signup and marks code as used', async () => {
    mockValidInviteCode();
    mockSignUp.mockResolvedValue({
      data: { user: { id: 'new-user-1', email: 'pilot@example.com' } },
      error: null,
    });
    const res = await POST(
      makeRequest({
        email: 'pilot@example.com',
        password: 'securepass123',
        fullName: 'Pilot User',
        orgName: 'Pilot Co',
        inviteCode: 'BOOTS-PILOT-003',
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    // Verify the admin client was used to backfill user ID on invite code
    expect(mockAdminChain.update).toHaveBeenCalled();
  });
});
