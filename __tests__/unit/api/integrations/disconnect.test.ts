import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockRequireRole = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

// Supabase chain mocks
const mockMaybeSingle = vi.fn();
const mockDeleteEq3 = vi.fn(); // result of .delete().eq().eq().eq()
const mockUpdateEq = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            in: vi.fn(() => ({
              maybeSingle: mockMaybeSingle,
            })),
          })),
        })),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: mockDeleteEq3,
          })),
        })),
      })),
      update: vi.fn((patch: Record<string, unknown>) => ({
        eq: (_col: string, id: string) => ({
          eq: () => mockUpdateEq(patch, id),
        }),
      })),
    })),
  })),
}));

async function callPOST(provider: string) {
  const { POST } = await import(
    '@/app/api/integrations/[provider]/disconnect/route'
  );
  const req = new NextRequest(
    new Request(
      `http://localhost/api/integrations/${provider}/disconnect`,
      { method: 'POST' },
    ),
  );
  return POST(req, { params: Promise.resolve({ provider }) });
}

describe('POST /api/integrations/[provider]/disconnect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireRole.mockResolvedValue({
      userId: 'user-123',
      orgId: 'org-abc',
      role: 'owner',
    });
    mockMaybeSingle.mockResolvedValue({
      data: { id: 'source-1', status: 'active' },
      error: null,
    });
    mockDeleteEq3.mockResolvedValue({ data: null, error: null });
    mockUpdateEq.mockResolvedValue({ data: null, error: null });
  });

  afterEach(() => {
    vi.resetModules();
  });

  test('returns 401 when unauthenticated', async () => {
    mockRequireRole.mockResolvedValueOnce(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const res = await callPOST('hubspot');
    expect(res.status).toBe(401);
  });

  test('returns 400 for unknown provider', async () => {
    const res = await callPOST('slack');
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/Invalid provider/);
  });

  test('returns 404 when no connection exists for that provider', async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    const res = await callPOST('hubspot');
    expect(res.status).toBe(404);
  });

  test('happy path: clears prior revoked row and marks current row revoked', async () => {
    const res = await callPOST('hubspot');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, provider: 'hubspot' });

    // Verify the prior-revoked cleanup ran before the UPDATE.
    expect(mockDeleteEq3).toHaveBeenCalledTimes(1);

    // Verify update patch nulls out vault refs and flips status to revoked.
    expect(mockUpdateEq).toHaveBeenCalledTimes(1);
    const [patch, id] = mockUpdateEq.mock.calls[0];
    expect(id).toBe('source-1');
    expect(patch).toMatchObject({
      status: 'revoked',
      status_message: 'disconnected_by_user',
      access_token_vault_id: null,
      refresh_token_vault_id: null,
      oauth_state: null,
      token_expires_at: null,
    });
  });

  test('survives reconnect-then-disconnect cycle (prior revoked row is deleted before UPDATE)', async () => {
    // Simulates: connect #1 → disconnect #1 (leaves revoked row) → connect #2 → disconnect #2 (this call).
    // Without the cleanup DELETE, the UPDATE would collide with connected_sources_unique_active.
    const res = await callPOST('hubspot');
    expect(res.status).toBe(200);
    // DELETE-then-UPDATE order is what prevents the 23505 violation.
    expect(mockDeleteEq3).toHaveBeenCalled();
    expect(mockUpdateEq).toHaveBeenCalled();
    const deleteCallOrder = mockDeleteEq3.mock.invocationCallOrder[0];
    const updateCallOrder = mockUpdateEq.mock.invocationCallOrder[0];
    expect(deleteCallOrder).toBeLessThan(updateCallOrder);
  });

  test('returns 500 when cleanup delete fails', async () => {
    mockDeleteEq3.mockResolvedValueOnce({
      data: null,
      error: { message: 'delete failed' },
    });
    const res = await callPOST('hubspot');
    expect(res.status).toBe(500);
  });

  test('returns 500 when update fails', async () => {
    mockUpdateEq.mockResolvedValueOnce({
      data: null,
      error: { message: 'update failed' },
    });
    const res = await callPOST('hubspot');
    expect(res.status).toBe(500);
  });

  test('can disconnect an error-state connection', async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: { id: 'source-err', status: 'error' },
      error: null,
    });
    const res = await callPOST('gmail');
    expect(res.status).toBe(200);
    const [, id] = mockUpdateEq.mock.calls[0];
    expect(id).toBe('source-err');
  });
});
