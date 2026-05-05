import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const SESSION_ID = '33333333-3333-4333-8333-333333333333';
const STORAGE_KEY = `${ORG_ID}/proposals/${SESSION_ID}/discovery.txt`;

const mockRequireRole = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireRole: (...roles: string[]) => mockRequireRole(...roles),
  requireSession: vi.fn(),
}));

const mockCheckRateLimit = vi.fn().mockReturnValue({
  allowed: true,
  remaining: 59,
  resetAt: Date.now() + 60_000,
});
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  RATE_LIMITS: {},
}));

const mockCreateSignedUploadUrl = vi.fn();
const mockInsertSingle = vi.fn();
const mockFromInsert = vi.fn();
vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: async () => ({
    storage: {
      from: () => ({
        createSignedUploadUrl: (...args: unknown[]) => mockCreateSignedUploadUrl(...args),
      }),
    },
    from: () => ({
      insert: (...args: unknown[]) => {
        mockFromInsert(...args);
        return {
          select: () => ({ single: () => mockInsertSingle() }),
        };
      },
    }),
  }),
}));

vi.mock('@/lib/api-error', () => ({
  safeError: (e: unknown) => (e instanceof Error ? e.message : 'Unknown error'),
}));

function makeRequest(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireRole.mockResolvedValue({ userId: USER_ID, orgId: ORG_ID, role: 'member' });
  mockCheckRateLimit.mockReturnValue({
    allowed: true,
    remaining: 59,
    resetAt: Date.now() + 60_000,
  });
});

describe('POST /api/proposals/uploads/presign', () => {
  it('returns 401 when requireRole rejects', async () => {
    mockRequireRole.mockResolvedValue(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const { POST } = await import('@/app/api/proposals/uploads/presign/route');
    const req = makeRequest('http://localhost/api/proposals/uploads/presign', {
      uploadSessionId: SESSION_ID,
      filename: 'discovery.txt',
      mimeType: 'text/plain',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('returns 429 when rate limit is exceeded', async () => {
    mockCheckRateLimit.mockReturnValueOnce({ allowed: false, remaining: 0, resetAt: Date.now() });
    const { POST } = await import('@/app/api/proposals/uploads/presign/route');
    const req = makeRequest('http://localhost/api/proposals/uploads/presign', {
      uploadSessionId: SESSION_ID,
      filename: 'discovery.txt',
      mimeType: 'text/plain',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(429);
  });

  it('rejects non-UUID uploadSessionId with 400', async () => {
    const { POST } = await import('@/app/api/proposals/uploads/presign/route');
    const req = makeRequest('http://localhost/api/proposals/uploads/presign', {
      uploadSessionId: 'not-a-uuid',
      filename: 'discovery.txt',
      mimeType: 'text/plain',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('rejects oversize file with 400', async () => {
    const { POST } = await import('@/app/api/proposals/uploads/presign/route');
    const req = makeRequest('http://localhost/api/proposals/uploads/presign', {
      uploadSessionId: SESSION_ID,
      filename: 'huge.pdf',
      mimeType: 'application/pdf',
      byteSize: 26 * 1024 * 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(String(json.error)).toMatch(/large/i);
  });

  it('rejects unsupported mime type with 400', async () => {
    const { POST } = await import('@/app/api/proposals/uploads/presign/route');
    const req = makeRequest('http://localhost/api/proposals/uploads/presign', {
      uploadSessionId: SESSION_ID,
      filename: 'photo.png',
      mimeType: 'image/png',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('rejects unsupported extension even with allowed mime type', async () => {
    const { POST } = await import('@/app/api/proposals/uploads/presign/route');
    const req = makeRequest('http://localhost/api/proposals/uploads/presign', {
      uploadSessionId: SESSION_ID,
      filename: 'discovery.exe',
      mimeType: 'text/plain',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns signed URL with org-scoped storage key on happy path', async () => {
    mockCreateSignedUploadUrl.mockResolvedValue({
      data: { signedUrl: 'https://supabase.example/signed/abc', token: 'tok-123' },
      error: null,
    });
    const { POST } = await import('@/app/api/proposals/uploads/presign/route');
    const req = makeRequest('http://localhost/api/proposals/uploads/presign', {
      uploadSessionId: SESSION_ID,
      filename: 'discovery.txt',
      mimeType: 'text/plain',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.storageKey).toBe(STORAGE_KEY);
    expect(json.signedUrl).toBe('https://supabase.example/signed/abc');
    expect(json.token).toBe('tok-123');
    expect(mockCreateSignedUploadUrl).toHaveBeenCalledWith(STORAGE_KEY, { upsert: false });
  });

  it('sanitizes path-traversal characters in filenames', async () => {
    mockCreateSignedUploadUrl.mockResolvedValue({
      data: { signedUrl: 'https://supabase.example/signed/abc', token: 'tok-123' },
      error: null,
    });
    const { POST } = await import('@/app/api/proposals/uploads/presign/route');
    const req = makeRequest('http://localhost/api/proposals/uploads/presign', {
      uploadSessionId: SESSION_ID,
      filename: '../etc/passwd.txt',
      mimeType: 'text/plain',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.storageKey).toBe(`${ORG_ID}/proposals/${SESSION_ID}/etc_passwd.txt`);
  });
});

describe('POST /api/proposals/uploads', () => {
  it('returns 401 when requireRole rejects', async () => {
    mockRequireRole.mockResolvedValue(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const { POST } = await import('@/app/api/proposals/uploads/route');
    const req = makeRequest('http://localhost/api/proposals/uploads', {
      uploadSessionId: SESSION_ID,
      storageKey: STORAGE_KEY,
      filename: 'discovery.txt',
      mimeType: 'text/plain',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('rejects storageKey that does not match the session+org prefix', async () => {
    const { POST } = await import('@/app/api/proposals/uploads/route');
    const otherOrg = '99999999-9999-4999-8999-999999999999';
    const req = makeRequest('http://localhost/api/proposals/uploads', {
      uploadSessionId: SESSION_ID,
      storageKey: `${otherOrg}/proposals/${SESSION_ID}/discovery.txt`,
      filename: 'discovery.txt',
      mimeType: 'text/plain',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('inserts the row and returns uploadId on happy path', async () => {
    mockInsertSingle.mockResolvedValue({
      data: { id: 'upload-row-id' },
      error: null,
    });
    const { POST } = await import('@/app/api/proposals/uploads/route');
    const req = makeRequest('http://localhost/api/proposals/uploads', {
      uploadSessionId: SESSION_ID,
      storageKey: STORAGE_KEY,
      filename: 'discovery.txt',
      mimeType: 'text/plain',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.uploadId).toBe('upload-row-id');
    expect(mockFromInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        org_id: ORG_ID,
        upload_session_id: SESSION_ID,
        storage_key: STORAGE_KEY,
        filename: 'discovery.txt',
        mime_type: 'text/plain',
        byte_size: 1024,
        created_by: USER_ID,
      }),
    );
  });

  it('returns 500 when DB insert fails', async () => {
    mockInsertSingle.mockResolvedValue({
      data: null,
      error: { message: 'rls violation' },
    });
    const { POST } = await import('@/app/api/proposals/uploads/route');
    const req = makeRequest('http://localhost/api/proposals/uploads', {
      uploadSessionId: SESSION_ID,
      storageKey: STORAGE_KEY,
      filename: 'discovery.txt',
      mimeType: 'text/plain',
      byteSize: 1024,
    });
    const res = await POST(req);
    expect(res.status).toBe(500);
  });
});
