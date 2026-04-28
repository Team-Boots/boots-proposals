/**
 * Auth Helpers Unit Tests
 *
 * Tests getSessionContext(), requireSession(), and requireRole()
 * with mocked Supabase responses.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// We need to mock the supabase module before importing auth-helpers
const mockGetUser = vi.fn();
const mockProfileSelect = vi.fn();
const mockMemberSelect = vi.fn();

// Chain builder for Supabase queries
function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  chain.maybeSingle = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn((table: string) => {
      if (table === 'profiles') return createChain(mockProfileSelect());
      if (table === 'org_members') return createChain(mockMemberSelect());
      return createChain({ data: null, error: null });
    }),
  })),
}));

// Import after mocks are defined
import { getSessionContext, requireSession, requireRole } from '@/lib/auth-helpers';

describe('getSessionContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns null when user is not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: { message: 'No session' } });

    const result = await getSessionContext();
    expect(result).toBeNull();
  });

  test('returns null when profile has no active_org_id', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } },
      error: null,
    });
    mockProfileSelect.mockReturnValue({
      data: { active_org_id: null },
      error: null,
    });

    const result = await getSessionContext();
    expect(result).toBeNull();
  });

  test('returns null when user has no membership in active org', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } },
      error: null,
    });
    mockProfileSelect.mockReturnValue({
      data: { active_org_id: 'org-456' },
      error: null,
    });
    mockMemberSelect.mockReturnValue({
      data: null,
      error: null,
    });

    const result = await getSessionContext();
    expect(result).toBeNull();
  });

  test('returns session context for authenticated user with org', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } },
      error: null,
    });
    mockProfileSelect.mockReturnValue({
      data: { active_org_id: 'org-456' },
      error: null,
    });
    mockMemberSelect.mockReturnValue({
      data: { role: 'owner' },
      error: null,
    });

    const result = await getSessionContext();
    expect(result).toEqual({
      userId: 'user-123',
      orgId: 'org-456',
      role: 'owner',
    });
  });

  test('returns correct role from membership', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-789' } },
      error: null,
    });
    mockProfileSelect.mockReturnValue({
      data: { active_org_id: 'org-abc' },
      error: null,
    });
    mockMemberSelect.mockReturnValue({
      data: { role: 'viewer' },
      error: null,
    });

    const result = await getSessionContext();
    expect(result).toEqual({
      userId: 'user-789',
      orgId: 'org-abc',
      role: 'viewer',
    });
  });
});

describe('requireSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns Response(401) when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: { message: 'No session' } });

    const result = await requireSession();
    expect(result).toBeInstanceOf(Response);
    const res = result as Response;
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toBe('Unauthorized');
  });

  test('returns SessionContext when authenticated', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } },
      error: null,
    });
    mockProfileSelect.mockReturnValue({
      data: { active_org_id: 'org-456' },
      error: null,
    });
    mockMemberSelect.mockReturnValue({
      data: { role: 'admin' },
      error: null,
    });

    const result = await requireSession();
    expect(result).not.toBeInstanceOf(Response);
    expect(result).toEqual({
      userId: 'user-123',
      orgId: 'org-456',
      role: 'admin',
    });
  });
});

describe('requireRole', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns Response(401) when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: { message: 'No session' } });

    const result = await requireRole('owner');
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(401);
  });

  test('returns Response(403) when role is insufficient', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } },
      error: null,
    });
    mockProfileSelect.mockReturnValue({
      data: { active_org_id: 'org-456' },
      error: null,
    });
    mockMemberSelect.mockReturnValue({
      data: { role: 'viewer' },
      error: null,
    });

    const result = await requireRole('owner', 'admin');
    expect(result).toBeInstanceOf(Response);
    const res = result as Response;
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toBe('Forbidden');
  });

  test('returns SessionContext when role is allowed', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } },
      error: null,
    });
    mockProfileSelect.mockReturnValue({
      data: { active_org_id: 'org-456' },
      error: null,
    });
    mockMemberSelect.mockReturnValue({
      data: { role: 'admin' },
      error: null,
    });

    const result = await requireRole('admin', 'owner');
    expect(result).toEqual({
      userId: 'user-123',
      orgId: 'org-456',
      role: 'admin',
    });
  });

  test('allows owner role when member is required', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } },
      error: null,
    });
    mockProfileSelect.mockReturnValue({
      data: { active_org_id: 'org-456' },
      error: null,
    });
    mockMemberSelect.mockReturnValue({
      data: { role: 'owner' },
      error: null,
    });

    // Owner should be allowed when 'member' role is required
    const result = await requireRole('member', 'admin', 'owner');
    expect(result).toEqual({
      userId: 'user-123',
      orgId: 'org-456',
      role: 'owner',
    });
  });
});
