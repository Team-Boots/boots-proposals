/**
 * HIGH-2: Mass Assignment Allowlist on PUT /api/services/[id]
 *
 * Verifies that only whitelisted mutable fields are passed to Supabase update.
 * Forbidden fields like id, org_id, created_at must be stripped.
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
const mockUpdateData = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: () => ({
      update: (data: Record<string, unknown>) => {
        mockUpdateData(data);
        return {
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'svc-1', name: 'Updated' },
                  error: null,
                }),
              }),
            }),
          }),
        };
      },
    }),
  })),
}));

import { PUT } from '@/app/api/services/[id]/route';

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

function makePutRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/services/svc-1', {
    method: 'PUT',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('PUT /api/services/[id] — mass assignment protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(validSession);
  });

  test('strips forbidden fields (id, org_id, created_at, updated_at) from update payload', async () => {
    const body = {
      id: 'injected-id',
      org_id: 'injected-org',
      created_at: '2020-01-01',
      updated_at: '2020-01-01',
      name: 'Legit Name',
      price: 100,
    };

    await PUT(makePutRequest(body), makeParams('svc-1'));

    const passedData = mockUpdateData.mock.calls[0][0];
    expect(passedData).not.toHaveProperty('id');
    expect(passedData).not.toHaveProperty('org_id');
    expect(passedData).not.toHaveProperty('created_at');
    expect(passedData).not.toHaveProperty('updated_at');
  });

  test('includes valid mutable fields in update payload', async () => {
    const body = {
      name: 'New Service',
      description: 'A description',
      price: 250,
      unit: 'per hour',
      category: 'consulting',
      is_active: true,
    };

    await PUT(makePutRequest(body), makeParams('svc-1'));

    const passedData = mockUpdateData.mock.calls[0][0];
    expect(passedData.name).toBe('New Service');
    expect(passedData.description).toBe('A description');
    expect(passedData.price).toBe(250);
    expect(passedData.unit).toBe('per hour');
    expect(passedData.category).toBe('consulting');
    expect(passedData.is_active).toBe(true);
  });

  test('ignores completely unknown fields not in allowlist', async () => {
    const body = {
      name: 'Valid',
      __proto__: 'hack',
      constructor: 'evil',
      admin: true,
      secret_key: 'stolen',
    };

    await PUT(makePutRequest(body), makeParams('svc-1'));

    const passedData = mockUpdateData.mock.calls[0][0];
    expect(passedData).toEqual({ name: 'Valid' });
  });

  test('omits undefined fields from update payload', async () => {
    const body = { name: 'Only Name' };

    await PUT(makePutRequest(body), makeParams('svc-1'));

    const passedData = mockUpdateData.mock.calls[0][0];
    expect(Object.keys(passedData)).toEqual(['name']);
  });
});
