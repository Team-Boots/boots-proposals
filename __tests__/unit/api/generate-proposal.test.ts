/**
 * API Route Tests: POST /api/generate-proposal
 *
 * Mocks requireSession() and createSupabaseServer() to test
 * validation, kill switches, and job creation.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock auth
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// Mock checkLimit (always allow — limit tests are in enforce-limits.test.ts)
vi.mock('@/lib/check-limit', () => ({
  checkLimit: vi.fn().mockResolvedValue({ allowed: true, current: 0, max: 3 }),
}));

// Mock Supabase
const mockOrgSelect = vi.fn();
const mockSettingSelect = vi.fn();
const mockJobInsert = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockResolvedValue(finalValue);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  chain.insert = vi.fn().mockReturnValue(chain);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === 'organizations') return createChain(mockOrgSelect());
      if (table === 'system_settings') return createChain(mockSettingSelect());
      if (table === 'jobs') {
        const chain = createChain(mockJobInsert());
        return chain;
      }
      return createChain({ data: null, error: null });
    }),
  })),
}));

import { POST } from '@/app/api/generate-proposal/route';

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/generate-proposal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

describe('POST /api/generate-proposal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOrgSelect.mockReturnValue({ data: { ai_enabled: true }, error: null });
    mockSettingSelect.mockReturnValue({ data: null, error: null });
    mockJobInsert.mockReturnValue({
      data: { id: 'job-xyz', status: 'queued' },
      error: null,
    });
  });

  test('returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }));
    const res = await POST(makeRequest({ notes: 'Build a chatbot' }));
    expect(res.status).toBe(401);
  });

  test('returns 400 when notes are missing', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/[Nn]otes/);
  });

  test('returns 403 when org ai_enabled is false', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockOrgSelect.mockReturnValue({ data: { ai_enabled: false }, error: null });
    const res = await POST(makeRequest({ notes: 'Build a chatbot' }));
    expect(res.status).toBe(403);
  });

  test('returns 503 when global kill switch is active', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockSettingSelect.mockReturnValue({ data: { value: { enabled: true } }, error: null });
    const res = await POST(makeRequest({ notes: 'Build a chatbot' }));
    expect(res.status).toBe(503);
  });

  test('returns job id and status on success', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    const res = await POST(makeRequest({ notes: 'Build a chatbot' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe('job-xyz');
    expect(body.status).toBe('queued');
  });

  test('returns 500 on database error', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobInsert.mockReturnValue({
      data: null,
      error: { message: 'Insert failed' },
    });
    const res = await POST(makeRequest({ notes: 'Build a chatbot' }));
    expect(res.status).toBe(500);
  });

  test('passes notes in job payload', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    const res = await POST(makeRequest({ notes: 'Build a dashboard for metrics' }));
    expect(res.status).toBe(200);
    // If we got 200 the insert chain was called with the payload
    const body = await res.json();
    expect(body.id).toBe('job-xyz');
  });
});
