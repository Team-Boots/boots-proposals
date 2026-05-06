import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const SESSION_ID = '33333333-3333-4333-8333-333333333333';
const RUN_ID = '44444444-4444-4444-8444-444444444444';

const mockRequireRole = vi.fn();
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireRole: (...roles: string[]) => mockRequireRole(...roles),
  requireSession: () => mockRequireSession(),
}));

const mockCheckRateLimit = vi.fn().mockReturnValue({
  allowed: true,
  remaining: 9,
  resetAt: Date.now() + 60_000,
});
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  RATE_LIMITS: {},
}));

const mockUploadsSelect = vi.fn();
const mockOrgSelect = vi.fn().mockResolvedValue({ data: { ai_enabled: true }, error: null });
const mockSettingSelect = vi.fn().mockResolvedValue({ data: null, error: null });
const mockJobInsertSingle = vi.fn();
const mockJobSelectSingle = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: async () => ({
    from: (table: string) => {
      if (table === 'proposal_uploads') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ limit: () => mockUploadsSelect() }),
            }),
          }),
        };
      }
      if (table === 'organizations') {
        return {
          select: () => ({
            eq: () => ({ single: () => mockOrgSelect() }),
          }),
        };
      }
      if (table === 'system_settings') {
        return {
          select: () => ({
            eq: () => ({ single: () => mockSettingSelect() }),
          }),
        };
      }
      if (table === 'jobs') {
        return {
          insert: () => ({
            select: () => ({ single: () => mockJobInsertSingle() }),
          }),
          select: () => ({
            eq: () => ({
              eq: () => ({ single: () => mockJobSelectSingle() }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  }),
}));

vi.mock('@/lib/api-error', () => ({
  safeError: (e: unknown) => (e instanceof Error ? e.message : 'Unknown error'),
}));

vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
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
  mockRequireSession.mockResolvedValue({ userId: USER_ID, orgId: ORG_ID, role: 'member' });
  mockCheckRateLimit.mockReturnValue({
    allowed: true,
    remaining: 9,
    resetAt: Date.now() + 60_000,
  });
  mockOrgSelect.mockResolvedValue({ data: { ai_enabled: true }, error: null });
  mockSettingSelect.mockResolvedValue({ data: null, error: null });
});

describe('POST /api/proposals/extract-deal-brief', () => {
  it('returns 429 when rate limited', async () => {
    mockCheckRateLimit.mockReturnValueOnce({ allowed: false, remaining: 0, resetAt: Date.now() });
    const { POST } = await import('@/app/api/proposals/extract-deal-brief/route');
    const req = makeRequest('http://localhost/api/proposals/extract-deal-brief', {
      uploadSessionId: SESSION_ID,
    });
    const res = await POST(req);
    expect(res.status).toBe(429);
  });

  it('returns 401 when requireRole rejects', async () => {
    mockRequireRole.mockResolvedValue(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const { POST } = await import('@/app/api/proposals/extract-deal-brief/route');
    const req = makeRequest('http://localhost/api/proposals/extract-deal-brief', {
      uploadSessionId: SESSION_ID,
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('rejects non-UUID uploadSessionId with 400', async () => {
    const { POST } = await import('@/app/api/proposals/extract-deal-brief/route');
    const req = makeRequest('http://localhost/api/proposals/extract-deal-brief', {
      uploadSessionId: 'not-a-uuid',
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 400 when no uploads exist for the session', async () => {
    mockUploadsSelect.mockResolvedValue({ data: [], error: null });
    const { POST } = await import('@/app/api/proposals/extract-deal-brief/route');
    const req = makeRequest('http://localhost/api/proposals/extract-deal-brief', {
      uploadSessionId: SESSION_ID,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(String(json.error)).toMatch(/no uploads/i);
  });

  it('returns 403 when org ai_enabled=false', async () => {
    mockUploadsSelect.mockResolvedValue({ data: [{ id: 'u1' }], error: null });
    mockOrgSelect.mockResolvedValueOnce({ data: { ai_enabled: false }, error: null });
    const { POST } = await import('@/app/api/proposals/extract-deal-brief/route');
    const req = makeRequest('http://localhost/api/proposals/extract-deal-brief', {
      uploadSessionId: SESSION_ID,
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it('returns 503 when global kill switch is enabled', async () => {
    mockUploadsSelect.mockResolvedValue({ data: [{ id: 'u1' }], error: null });
    mockSettingSelect.mockResolvedValueOnce({
      data: { value: { enabled: true } },
      error: null,
    });
    const { POST } = await import('@/app/api/proposals/extract-deal-brief/route');
    const req = makeRequest('http://localhost/api/proposals/extract-deal-brief', {
      uploadSessionId: SESSION_ID,
    });
    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it('enqueues an extract_deal_brief job and returns runId on happy path', async () => {
    mockUploadsSelect.mockResolvedValue({ data: [{ id: 'u1' }], error: null });
    mockJobInsertSingle.mockResolvedValue({
      data: { id: RUN_ID, status: 'queued' },
      error: null,
    });
    const { POST } = await import('@/app/api/proposals/extract-deal-brief/route');
    const req = makeRequest('http://localhost/api/proposals/extract-deal-brief', {
      uploadSessionId: SESSION_ID,
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.runId).toBe(RUN_ID);
    expect(json.status).toBe('queued');
  });
});

describe('GET /api/proposals/extract-deal-brief/[runId]', () => {
  it('returns 401 when requireSession rejects', async () => {
    mockRequireSession.mockResolvedValue(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const { GET } = await import('@/app/api/proposals/extract-deal-brief/[runId]/route');
    const res = await GET(new NextRequest('http://localhost/api/proposals/extract-deal-brief/' + RUN_ID), {
      params: Promise.resolve({ runId: RUN_ID }),
    });
    expect(res.status).toBe(401);
  });

  it('rejects non-UUID runId with 400', async () => {
    const { GET } = await import('@/app/api/proposals/extract-deal-brief/[runId]/route');
    const res = await GET(new NextRequest('http://localhost/api/proposals/extract-deal-brief/bogus'), {
      params: Promise.resolve({ runId: 'bogus' }),
    });
    expect(res.status).toBe(400);
  });

  it('returns 404 when job is not found', async () => {
    mockJobSelectSingle.mockResolvedValue({ data: null, error: { message: 'not found' } });
    const { GET } = await import('@/app/api/proposals/extract-deal-brief/[runId]/route');
    const res = await GET(new NextRequest('http://localhost/api/proposals/extract-deal-brief/' + RUN_ID), {
      params: Promise.resolve({ runId: RUN_ID }),
    });
    expect(res.status).toBe(404);
  });

  it('returns 400 when job is not an extract_deal_brief job', async () => {
    mockJobSelectSingle.mockResolvedValue({
      data: {
        id: RUN_ID,
        status: 'completed',
        result: null,
        error: null,
        error_code: null,
        job_type: 'generate_proposal',
      },
      error: null,
    });
    const { GET } = await import('@/app/api/proposals/extract-deal-brief/[runId]/route');
    const res = await GET(new NextRequest('http://localhost/api/proposals/extract-deal-brief/' + RUN_ID), {
      params: Promise.resolve({ runId: RUN_ID }),
    });
    expect(res.status).toBe(400);
  });

  it('returns brief and status on happy path', async () => {
    const validBrief = {
      clientName: { value: 'Acme', status: 'found', evidence: 'transcript' },
      primaryContact: { value: '', status: 'missing', evidence: null },
      projectGoal: { value: 'Site', status: 'found', evidence: 'transcript' },
      painPoints: { value: ['slow'], status: 'inferred', evidence: 'transcript' },
      deliverables: { value: [], status: 'missing', evidence: null },
      budgetSignal: { value: '', status: 'missing', evidence: null },
      timeline: { value: '', status: 'missing', evidence: null },
      pricingModel: { value: '', status: 'missing', evidence: null },
      approvalTerms: { value: '', status: 'missing', evidence: null },
    };
    mockJobSelectSingle.mockResolvedValue({
      data: {
        id: RUN_ID,
        status: 'completed',
        result: { brief: validBrief, filesParsed: 1, filesFailed: 0, corpusTruncated: false },
        error: null,
        error_code: null,
        job_type: 'extract_deal_brief',
      },
      error: null,
    });
    const { GET } = await import('@/app/api/proposals/extract-deal-brief/[runId]/route');
    const res = await GET(new NextRequest('http://localhost/api/proposals/extract-deal-brief/' + RUN_ID), {
      params: Promise.resolve({ runId: RUN_ID }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.runId).toBe(RUN_ID);
    expect(json.status).toBe('completed');
    expect(json.brief.clientName.value).toBe('Acme');
    expect(json.filesParsed).toBe(1);
  });

  it('returns brief=null when job is still running', async () => {
    mockJobSelectSingle.mockResolvedValue({
      data: {
        id: RUN_ID,
        status: 'running',
        result: null,
        error: null,
        error_code: null,
        job_type: 'extract_deal_brief',
      },
      error: null,
    });
    const { GET } = await import('@/app/api/proposals/extract-deal-brief/[runId]/route');
    const res = await GET(new NextRequest('http://localhost/api/proposals/extract-deal-brief/' + RUN_ID), {
      params: Promise.resolve({ runId: RUN_ID }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('running');
    expect(json.brief).toBeNull();
  });
});
