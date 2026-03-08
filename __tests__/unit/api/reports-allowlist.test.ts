/**
 * HIGH-3: Mass Assignment Allowlist on PUT /api/reports/[id]
 *
 * Verifies that only whitelisted mutable fields are passed to Supabase update.
 * Forbidden fields like id, org_id, created_at, status, slug must be stripped.
 * Also verifies enterprise plan gate on the PUT endpoint.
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
const mockOrgPlan = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: (table: string) => {
      if (table === 'organizations') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockImplementation(() => mockOrgPlan()),
            }),
          }),
        };
      }
      // reports table
      return {
        update: (data: Record<string, unknown>) => {
          mockUpdateData(data);
          return {
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: 'rpt-1', title: 'Updated' },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        },
      };
    },
  })),
}));

import { PUT } from '@/app/api/reports/[id]/route';

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

function makePutRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/reports/rpt-1', {
    method: 'PUT',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('PUT /api/reports/[id] — mass assignment protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(validSession);
    mockOrgPlan.mockResolvedValue({ data: { plan: 'enterprise' }, error: null });
  });

  test('strips forbidden fields (id, org_id, created_at, status, slug) from update payload', async () => {
    const body = {
      id: 'injected-id',
      org_id: 'injected-org',
      created_at: '2020-01-01',
      updated_at: '2020-01-01',
      status: 'published',
      slug: 'evil-slug',
      title: 'Legit Title',
    };

    await PUT(makePutRequest(body), makeParams('rpt-1'));

    const passedData = mockUpdateData.mock.calls[0][0];
    expect(passedData).not.toHaveProperty('id');
    expect(passedData).not.toHaveProperty('org_id');
    expect(passedData).not.toHaveProperty('created_at');
    expect(passedData).not.toHaveProperty('updated_at');
    expect(passedData).not.toHaveProperty('status');
    expect(passedData).not.toHaveProperty('slug');
  });

  test('includes valid mutable fields in update payload', async () => {
    const body = {
      title: 'Q1 Report',
      subtitle: 'Summary',
      client_name: 'Acme Corp',
      author_name: 'Jane Doe',
      sections: [{ heading: 'Intro', body: 'text' }],
      source_documents: ['doc1.pdf'],
      report_type: 'quarterly',
    };

    await PUT(makePutRequest(body), makeParams('rpt-1'));

    const passedData = mockUpdateData.mock.calls[0][0];
    expect(passedData.title).toBe('Q1 Report');
    expect(passedData.subtitle).toBe('Summary');
    expect(passedData.client_name).toBe('Acme Corp');
    expect(passedData.author_name).toBe('Jane Doe');
    expect(passedData.sections).toEqual([{ heading: 'Intro', body: 'text' }]);
    expect(passedData.source_documents).toEqual(['doc1.pdf']);
    expect(passedData.report_type).toBe('quarterly');
  });

  test('returns 403 when org is not on enterprise plan', async () => {
    mockOrgPlan.mockResolvedValue({ data: { plan: 'free' }, error: null });

    const res = await PUT(
      makePutRequest({ title: 'test' }),
      makeParams('rpt-1'),
    );

    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toContain('Enterprise');
  });
});
