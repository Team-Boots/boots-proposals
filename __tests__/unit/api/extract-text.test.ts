/**
 * API Route Tests: POST /api/extract-text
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

// Mock Supabase
const mockOrgSelect = vi.fn();
const mockSettingSelect = vi.fn();
const mockJobInsert = vi.fn();
const mockStorageList = vi.fn();

function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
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
    storage: {
      from: vi.fn(() => ({
        list: mockStorageList,
      })),
    },
  })),
}));

import { POST } from '@/app/api/extract-text/route';

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/extract-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

describe('POST /api/extract-text', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStorageList.mockResolvedValue({ data: [{ metadata: { size: 1024 } }] });
    mockOrgSelect.mockReturnValue({ data: { ai_enabled: true }, error: null });
    mockSettingSelect.mockReturnValue({ data: null, error: null });
    mockJobInsert.mockReturnValue({
      data: { id: 'job-abc', status: 'queued' },
      error: null,
    });
  });

  test('returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }));
    const res = await POST(makeRequest({ storage_path: 'a/b.pdf', filename: 'b.pdf' }));
    expect(res.status).toBe(401);
  });

  test('returns 400 when storage_path is missing', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    const res = await POST(makeRequest({ filename: 'test.pdf' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/storage_path/);
  });

  test('returns 400 when filename is missing', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    const res = await POST(makeRequest({ storage_path: 'org/test.pdf' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/filename/);
  });

  test('returns 403 when org ai_enabled is false', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockOrgSelect.mockReturnValue({ data: { ai_enabled: false }, error: null });
    const res = await POST(makeRequest({ storage_path: 'a/b.pdf', filename: 'b.pdf' }));
    expect(res.status).toBe(403);
  });

  test('returns 503 when global kill switch is active', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockSettingSelect.mockReturnValue({ data: { value: { enabled: true } }, error: null });
    const res = await POST(makeRequest({ storage_path: 'a/b.pdf', filename: 'b.pdf' }));
    expect(res.status).toBe(503);
  });

  test('returns job id and status on success', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    const res = await POST(makeRequest({ storage_path: 'org/doc.pdf', filename: 'doc.pdf' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe('job-abc');
    expect(body.status).toBe('queued');
  });

  test('returns 413 when file exceeds 10MB', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockStorageList.mockResolvedValue({ data: [{ metadata: { size: 11 * 1024 * 1024 } }] });
    const res = await POST(makeRequest({ storage_path: 'org/huge.pdf', filename: 'huge.pdf' }));
    expect(res.status).toBe(413);
    const body = await res.json();
    expect(body.error).toMatch(/too large/i);
  });

  test('returns 500 on database error', async () => {
    mockRequireSession.mockResolvedValue(validSession);
    mockJobInsert.mockReturnValue({
      data: null,
      error: { message: 'Database connection failed' },
    });
    const res = await POST(makeRequest({ storage_path: 'a/b.pdf', filename: 'b.pdf' }));
    expect(res.status).toBe(500);
  });
});
