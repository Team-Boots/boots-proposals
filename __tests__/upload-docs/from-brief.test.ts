import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const SESSION_ID = '33333333-3333-4333-8333-333333333333';
const PROPOSAL_ID = '55555555-5555-4555-8555-555555555555';

// ── Mocks ────────────────────────────────────────────────────────────────────

const mockRequireRole = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireRole: (...roles: string[]) => mockRequireRole(...roles),
}));

const mockCheckRateLimit = vi.fn();
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  RATE_LIMITS: { aiGeneration: { max: 10, windowSeconds: 60 } },
}));

const mockCheckLimit = vi.fn();
vi.mock('@/lib/check-limit', () => ({
  checkLimit: (...args: unknown[]) => mockCheckLimit(...args),
}));

vi.mock('@/lib/api-error', () => ({
  safeError: (e: unknown) => (e instanceof Error ? e.message : 'Unknown error'),
}));

vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@sentry/nextjs', () => ({
  captureException: vi.fn(),
}));

vi.mock('@/config/brand', () => ({
  BRAND: { proposal: { coverFooter: 'Test Co.' } },
}));

// Supabase mock: a programmable per-table interface. Each test overrides what
// it cares about; the default returns safe success values.

interface TableHandlers {
  insert?: (row: unknown) => Promise<{ data: unknown; error: unknown }>;
  update?: (row: unknown) => Promise<{ data: unknown; error: unknown }>;
  delete?: () => Promise<{ data: unknown; error: unknown }>;
  selectSingle?: () => Promise<{ data: unknown; error: unknown }>;
  selectList?: () => Promise<{ data: unknown; error: unknown }>;
}

let tableHandlers: Record<string, TableHandlers> = {};

function makeFromMock() {
  return (table: string) => {
    const h = tableHandlers[table] ?? {};
    const insertChain = (row: unknown) => ({
      select: () => ({
        single: () => (h.insert ? h.insert(row) : Promise.resolve({ data: { id: 'fake' }, error: null })),
      }),
      // For inserts that don't .select() (e.g., proposal_context)
      then: (cb: (v: { data: unknown; error: unknown }) => unknown) =>
        (h.insert ? h.insert(row) : Promise.resolve({ data: null, error: null })).then(cb),
    });
    const updateChain = (row: unknown) => {
      const terminal = () => (h.update ? h.update(row) : Promise.resolve({ data: null, error: null }));
      const fluent = {
        eq: () => fluent,
        is: () => fluent,
        then: (cb: (v: { data: unknown; error: unknown }) => unknown) => terminal().then(cb),
      };
      return fluent;
    };
    const deleteChain = () => {
      const terminal = () => (h.delete ? h.delete() : Promise.resolve({ data: null, error: null }));
      const fluent = {
        eq: () => fluent,
        then: (cb: (v: { data: unknown; error: unknown }) => unknown) => terminal().then(cb),
      };
      return fluent;
    };
    const selectChain = () => ({
      eq: () => ({
        eq: () => ({
          single: () =>
            h.selectSingle ? h.selectSingle() : Promise.resolve({ data: null, error: null }),
        }),
        single: () =>
          h.selectSingle ? h.selectSingle() : Promise.resolve({ data: null, error: null }),
        order: () => ({
          limit: () => (h.selectList ? h.selectList() : Promise.resolve({ data: [], error: null })),
        }),
      }),
    });
    return {
      insert: insertChain,
      update: updateChain,
      delete: deleteChain,
      select: selectChain,
    };
  };
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: async () => ({ from: makeFromMock() }),
}));

// ── Helpers ──────────────────────────────────────────────────────────────────

function validBrief() {
  return {
    clientName: { value: 'Acme Dental', status: 'found', evidence: 'transcript' },
    primaryContact: { value: 'Michelle Park', status: 'found', evidence: 'transcript' },
    projectGoal: { value: 'Modernize site', status: 'found', evidence: 'transcript' },
    painPoints: { value: ['Slow load'], status: 'found', evidence: 'transcript' },
    deliverables: { value: ['New site'], status: 'found', evidence: 'transcript' },
    budgetSignal: { value: '~$25k', status: 'found', evidence: 'transcript' },
    timeline: { value: '6 weeks', status: 'found', evidence: 'transcript' },
    pricingModel: { value: 'Fixed', status: 'found', evidence: 'transcript' },
    approvalTerms: { value: 'NET 30', status: 'found', evidence: 'transcript' },
  };
}

function makeRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/proposals/from-brief', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function defaultHappyHandlers(): Record<string, TableHandlers> {
  return {
    organizations: {
      selectSingle: () =>
        Promise.resolve({
          data: { ai_enabled: true },
          error: null,
        }),
    },
    system_settings: {
      selectSingle: () => Promise.resolve({ data: null, error: null }),
    },
    proposals: {
      insert: () => Promise.resolve({ data: { id: PROPOSAL_ID }, error: null }),
      delete: () => Promise.resolve({ data: null, error: null }),
    },
    proposal_context: {
      insert: () => Promise.resolve({ data: null, error: null }),
    },
    proposal_uploads: {
      update: () => Promise.resolve({ data: null, error: null }),
    },
  };
}

// ── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireRole.mockResolvedValue({ userId: USER_ID, orgId: ORG_ID, role: 'member' });
  mockCheckRateLimit.mockReturnValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60_000 });
  mockCheckLimit.mockResolvedValue({ allowed: true, current: 0, max: 100 });
  tableHandlers = defaultHappyHandlers();
});

describe('POST /api/proposals/from-brief', () => {
  it('returns 429 when rate limited', async () => {
    mockCheckRateLimit.mockReturnValueOnce({ allowed: false, remaining: 0, resetAt: Date.now() + 60_000 });
    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: validBrief(), uploadSessionId: SESSION_ID }));
    expect(res.status).toBe(429);
  });

  it('returns 401 when unauthenticated', async () => {
    mockRequireRole.mockResolvedValueOnce(Response.json({ error: 'Unauthorized' }, { status: 401 }));
    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: validBrief(), uploadSessionId: SESSION_ID }));
    expect(res.status).toBe(401);
  });

  it('returns 400 when uploadSessionId is not a UUID', async () => {
    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: validBrief(), uploadSessionId: 'nope' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 when brief fails Zod validation', async () => {
    const bad = { ...validBrief(), clientName: { status: 'found' } };
    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: bad, uploadSessionId: SESSION_ID }));
    expect(res.status).toBe(400);
  });

  it('returns 403 when proposals tier limit reached', async () => {
    mockCheckLimit.mockImplementation((_orgId: string, resource: string) =>
      Promise.resolve(
        resource === 'proposals'
          ? { allowed: false, current: 5, max: 5 }
          : { allowed: true, current: 0, max: 100 },
      ),
    );
    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: validBrief(), uploadSessionId: SESSION_ID }));
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.limit).toBe('proposals');
  });

  it('returns 403 when ai_proposals limit reached', async () => {
    mockCheckLimit.mockImplementation((_orgId: string, resource: string) =>
      Promise.resolve(
        resource === 'ai_proposals'
          ? { allowed: false, current: 50, max: 50 }
          : { allowed: true, current: 0, max: 100 },
      ),
    );
    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: validBrief(), uploadSessionId: SESSION_ID }));
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.limit).toBe('ai_proposals');
  });

  it('returns 403 when org ai_enabled=false', async () => {
    tableHandlers.organizations = {
      selectSingle: () =>
        Promise.resolve({ data: { ai_enabled: false }, error: null }),
    };
    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: validBrief(), uploadSessionId: SESSION_ID }));
    expect(res.status).toBe(403);
  });

  it('returns 503 when global kill switch is enabled', async () => {
    tableHandlers.system_settings = {
      selectSingle: () => Promise.resolve({ data: { value: { enabled: true } }, error: null }),
    };
    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: validBrief(), uploadSessionId: SESSION_ID }));
    expect(res.status).toBe(503);
  });

  it('happy path: returns 201 with proposalId', async () => {
    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: validBrief(), uploadSessionId: SESSION_ID }));
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.proposalId).toBe(PROPOSAL_ID);
    expect(json.jobId).toBeUndefined();
  });

  it('rolls back the proposal row when proposal_context insert fails', async () => {
    const deleteSpy = vi.fn().mockResolvedValue({ data: null, error: null });
    tableHandlers.proposals = {
      insert: () => Promise.resolve({ data: { id: PROPOSAL_ID }, error: null }),
      delete: deleteSpy,
    };
    tableHandlers.proposal_context = {
      insert: () => Promise.resolve({ data: null, error: { message: 'fk violation' } }),
    };
    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: validBrief(), uploadSessionId: SESSION_ID }));
    expect(res.status).toBe(500);
    expect(deleteSpy).toHaveBeenCalled();
  });

  it('writes a FLAT answers shape to proposal_context (regression: brief must be flattened, not stored raw)', async () => {
    // The original bug: the route stored the raw nested DealBrief into
    // proposal_context.answers, so the editor's draft-section prepopulate
    // rejected it (deliverables/timeline were objects, not strings) and every
    // proposal opened empty. Assert the route now writes the flat shape.
    let capturedAnswers: Record<string, unknown> | undefined;
    tableHandlers.proposal_context = {
      insert: (row: unknown) => {
        capturedAnswers = (row as { answers: Record<string, unknown> }).answers;
        return Promise.resolve({ data: null, error: null });
      },
    };

    const { POST } = await import('@/app/api/proposals/from-brief/route');
    const res = await POST(makeRequest({ brief: validBrief(), uploadSessionId: SESSION_ID }));
    expect(res.status).toBe(201);
    expect(capturedAnswers).toBeDefined();

    const answers = capturedAnswers!;
    // Each ProposalContextAnswers field must be string|undefined — never the
    // nested {value,status,evidence} / array shape that broke prepopulate.
    for (const key of ['projectName', 'problemStatement', 'deliverables', 'timeline', 'investmentRange', 'technologies']) {
      const v = answers[key];
      expect(v === undefined || typeof v === 'string', `${key} must be string|undefined`).toBe(true);
    }
    // The raw DealBrief nested fields must NOT leak through.
    expect(answers.clientName).toBeUndefined();
    expect(answers.painPoints).toBeUndefined();
    // Mapping wired correctly through the route.
    expect(answers.deliverables).toBe('New site');
    expect(answers.timeline).toBe('6 weeks');
    expect(answers.projectName).toBe('Modernize site');
    // Provenance metadata preserved.
    expect((answers._meta as { source?: string } | undefined)?.source).toBe('upload');
  });
});
