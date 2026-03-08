/**
 * API Route Enforcement Tests
 *
 * Tests that POST routes return 403 when tier limits are reached,
 * and pass through when under limits.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock auth
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// Mock checkLimit
const mockCheckLimit = vi.fn();
vi.mock('@/lib/check-limit', () => ({
  checkLimit: (...args: unknown[]) => mockCheckLimit(...args),
}));

// Mock Supabase (needed for the actual insert calls when limit passes)
const mockInsert = vi.fn();
const mockOrgSelect = vi.fn();
const mockSettingSelect = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  chain.insert = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === 'organizations') return createChain(mockOrgSelect());
      if (table === 'system_settings') return createChain(mockSettingSelect());
      return createChain(mockInsert());
    }),
  })),
}));

import { POST as proposalsPOST } from '@/app/api/proposals/route';
import { POST as generatePOST } from '@/app/api/generate-proposal/route';
import { POST as contractsPOST } from '@/app/api/contracts/route';

const validSession = { userId: 'user-1', orgId: 'org-1', role: 'owner' };

function makeRequest(url: string, body: Record<string, unknown> = {}): NextRequest {
  return new NextRequest(`http://localhost:3000${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('API Route Limit Enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(validSession);
    mockOrgSelect.mockReturnValue({ data: { ai_enabled: true }, error: null });
    mockSettingSelect.mockReturnValue({ data: null, error: null });
    mockInsert.mockReturnValue({
      data: { id: 'new-1', slug: 'test', status: 'draft' },
      error: null,
    });
  });

  test('POST /api/proposals succeeds when under limit', async () => {
    mockCheckLimit.mockResolvedValue({ allowed: true, current: 5, max: 10 });
    const res = await proposalsPOST(makeRequest('/api/proposals', { project_name: 'Test' }));
    expect(res.status).toBe(201);
  });

  test('POST /api/proposals returns 403 when at limit', async () => {
    mockCheckLimit.mockResolvedValue({ allowed: false, current: 10, max: 10 });
    const res = await proposalsPOST(makeRequest('/api/proposals', { project_name: 'Test' }));
    expect(res.status).toBe(403);
  });

  test('403 response body matches expected shape', async () => {
    mockCheckLimit.mockResolvedValue({ allowed: false, current: 10, max: 10 });
    const res = await proposalsPOST(makeRequest('/api/proposals', { project_name: 'Test' }));
    const body = await res.json();
    expect(body).toEqual({
      error: 'limit_reached',
      limit: 'proposals',
      current: 10,
      max: 10,
      upgrade_url: '/pricing',
    });
  });

  test('POST /api/generate-proposal returns 403 when AI limit reached', async () => {
    mockCheckLimit.mockResolvedValue({ allowed: false, current: 3, max: 3 });
    const res = await generatePOST(makeRequest('/api/generate-proposal', { notes: 'test' }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.limit).toBe('ai_proposals');
  });

  test('POST /api/contracts returns 403 when contract limit reached', async () => {
    mockCheckLimit.mockResolvedValue({ allowed: false, current: 5, max: 5 });
    const res = await contractsPOST(makeRequest('/api/contracts', { title: 'Test' }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.limit).toBe('contracts');
  });

  test('starter plan user with same count is NOT blocked (higher limit)', async () => {
    // Starter has 100 proposal limit, so 10 is fine
    mockCheckLimit.mockResolvedValue({ allowed: true, current: 10, max: 100 });
    const res = await proposalsPOST(makeRequest('/api/proposals', { project_name: 'Test' }));
    expect(res.status).toBe(201);
  });
});
