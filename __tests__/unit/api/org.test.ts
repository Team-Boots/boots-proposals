/**
 * API Route Tests: GET /api/org and PATCH /api/org
 *
 * Tests the org endpoint that serves onboarding status
 * and handles org updates (name, branding, completed_onboarding).
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock auth
const mockRequireSession = vi.fn();
const mockRequireRole = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

// Mock Supabase
const mockOrgSelect = vi.fn();
const mockOrgUpdate = vi.fn();

function createSelectChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

function _createUpdateChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.update = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === 'organizations') {
        // Return a chain that supports both select and update
        const selectResult = mockOrgSelect();
        const updateResult = mockOrgUpdate();
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue(selectResult),
            }),
          }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue(updateResult),
          }),
        };
      }
      return createSelectChain({ data: null, error: null });
    }),
  })),
}));

import { GET, PATCH } from '@/app/api/org/route';

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

function makePatchRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/org', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('GET /api/org', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    );
    const res = await GET();
    expect(res.status).toBe(401);
  });

  test('returns org data with completed_onboarding field', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockOrgSelect.mockReturnValue({
      data: { id: 'org-456', name: 'Test Co', completed_onboarding: false },
      error: null,
    });

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe('org-456');
    expect(body.name).toBe('Test Co');
    expect(body.completed_onboarding).toBe(false);
  });

  test('returns completed_onboarding true for onboarded orgs', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockOrgSelect.mockReturnValue({
      data: { id: 'org-456', name: 'Boots AI', completed_onboarding: true },
      error: null,
    });

    const res = await GET();
    const body = await res.json();
    expect(body.completed_onboarding).toBe(true);
  });

  test('returns 500 on database error', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockOrgSelect.mockReturnValue({
      data: null,
      error: { message: 'DB connection failed' },
    });

    const res = await GET();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe('An unexpected error occurred');
  });
});

describe('PATCH /api/org', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns 401 when not authenticated', async () => {
    mockRequireRole.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    );
    const res = await PATCH(makePatchRequest({ name: 'New Name' }));
    expect(res.status).toBe(401);
  });

  test('returns 403 when user is not owner or admin', async () => {
    mockRequireRole.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403 }),
    );
    const res = await PATCH(makePatchRequest({ name: 'New Name' }));
    expect(res.status).toBe(403);
  });

  test('returns 400 when no fields provided', async () => {
    mockRequireRole.mockResolvedValue(validSession);
    const res = await PATCH(makePatchRequest({}));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/[Nn]o fields/);
  });

  test('updates name successfully', async () => {
    mockRequireRole.mockResolvedValue(validSession);
    mockOrgUpdate.mockReturnValue({ error: null });

    const res = await PATCH(makePatchRequest({ name: 'Updated Co' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });

  test('updates completed_onboarding successfully', async () => {
    mockRequireRole.mockResolvedValue(validSession);
    mockOrgUpdate.mockReturnValue({ error: null });

    const res = await PATCH(makePatchRequest({ completed_onboarding: true }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });

  test('returns 500 on database error', async () => {
    mockRequireRole.mockResolvedValue(validSession);
    mockOrgUpdate.mockReturnValue({ error: { message: 'Update failed' } });

    const res = await PATCH(makePatchRequest({ name: 'Fail' }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe('An unexpected error occurred');
  });
});
