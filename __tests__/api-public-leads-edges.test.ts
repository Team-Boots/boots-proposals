/**
 * Additional edge case tests for app/api/public/leads/route.ts
 *
 * Covers: rate limiting, missing env vars, deduplication (existing lead update),
 * insert failure, prospect intelligence paths, email normalization,
 * missing RESEND_API_KEY, and profile without companyName.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mocks ──────────────────────────────────────────────────────────────

vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://test.supabase.co');
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key');
vi.stubEnv('BOOTS_LEAD_ORG_ID', 'org-uuid-123');
vi.stubEnv('RESEND_API_KEY', 'test-resend-key');

const mockCheckRateLimit = vi.fn().mockReturnValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 });
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  RATE_LIMITS: { salesChat: { max: 10, windowSeconds: 60 } },
}));

// Build a chainable Supabase mock with configurable terminal values
function createChainableMock(resolveValue: { data: unknown; error: unknown }) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  const terminalMethods = ['single', 'maybeSingle'];
  const chainMethods = ['from', 'select', 'insert', 'update', 'upsert', 'eq', 'delete'];

  for (const method of chainMethods) {
    chain[method] = vi.fn().mockReturnValue(chain);
  }
  for (const method of terminalMethods) {
    chain[method] = vi.fn().mockResolvedValue(resolveValue);
  }

  return chain;
}

let mockChain: ReturnType<typeof createChainableMock>;

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => mockChain),
}));

const mockSend = vi.fn().mockResolvedValue({ id: 'email-123' });
vi.mock('resend', () => ({
  Resend: class MockResend {
    emails = { send: mockSend };
  },
}));

// ── Helpers ────────────────────────────────────────────────────────────

function buildRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/public/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// ── Tests ──────────────────────────────────────────────────────────────

describe('POST /api/public/leads — edge cases', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockReturnValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 });

    // Default: no existing lead, insert succeeds
    mockChain = createChainableMock({ data: null, error: null });
    const insertChain = createChainableMock({ data: { id: 'new-lead-id' }, error: null });
    mockChain.insert = vi.fn().mockReturnValue(insertChain);
    mockChain.upsert = vi.fn().mockResolvedValue({ error: null });

    // Re-stub env vars that tests may clear
    vi.stubEnv('BOOTS_LEAD_ORG_ID', 'org-uuid-123');
    vi.stubEnv('RESEND_API_KEY', 'test-resend-key');
  });

  it('returns 429 when rate limit is exceeded', async () => {
    mockCheckRateLimit.mockReturnValue({ allowed: false, remaining: 0, resetAt: Date.now() + 30000 });

    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(buildRequest({ name: 'Jane', email: 'jane@example.com' }));
    expect(res.status).toBe(429);
    const json = await res.json();
    expect(json.error).toBe('Too many requests');
  });

  it('returns 500 when BOOTS_LEAD_ORG_ID is not set', async () => {
    vi.stubEnv('BOOTS_LEAD_ORG_ID', '');

    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(buildRequest({ name: 'Jane', email: 'jane@example.com' }));
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.error).toBe('Lead capture not configured');
  });

  it('returns 400 when email is missing entirely', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(buildRequest({ name: 'Jane' }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe('Valid email is required');
  });

  it('returns 400 when name is empty/whitespace-only', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(buildRequest({ name: '   ', email: 'j@test.com' }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe('Name is required');
  });

  it('normalizes email to lowercase', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    await POST(buildRequest({ name: 'Jane', email: 'JANE@Example.COM' }));

    // The eq() call for dedup should use the lowercased email
    expect(mockChain.eq).toHaveBeenCalledWith('email', 'jane@example.com');
  });

  it('updates existing lead instead of inserting (dedup path)', async () => {
    // Override the default chain so that the select().eq().eq().single() resolves
    // with an existing lead record — triggering the update branch
    mockChain = createChainableMock({ data: { id: 'existing-lead-99' }, error: null });

    // Update chain for the .update().eq() call
    const updateChain = createChainableMock({ data: null, error: null });
    mockChain.update = vi.fn().mockReturnValue(updateChain);

    // Upsert for prospect_intelligence
    mockChain.upsert = vi.fn().mockResolvedValue({ error: null });

    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(
      buildRequest({
        name: 'Jane Updated',
        email: 'jane@example.com',
        profile: { companyName: 'JaneCo' },
      }),
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    // Update was called, not insert
    expect(mockChain.update).toHaveBeenCalled();
    // Email should NOT be sent for existing leads (dedup)
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('returns 500 when Supabase insert fails', async () => {
    const insertChain = createChainableMock({
      data: null,
      error: { message: 'DB connection failed', code: '500' },
    });
    mockChain.insert = vi.fn().mockReturnValue(insertChain);

    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(buildRequest({ name: 'Bob', email: 'bob@test.com' }));
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.error).toBe('Failed to save lead');
  });

  it('skips prospect_intelligence upsert when profile has no companyName', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    await POST(
      buildRequest({
        name: 'No Company',
        email: 'nocompany@test.com',
        profile: { industry: 'tech' },
      }),
    );

    // upsert should not have been called since companyName is falsy
    // The mock chain's upsert is set up but we verify by checking from() calls
    // The upsert is only called with from('prospect_intelligence')
    // We check that insert was called (for clients) but upsert was NOT
    expect(mockChain.insert).toHaveBeenCalled();
    expect(mockChain.upsert).not.toHaveBeenCalled();
  });

  it('skips email when RESEND_API_KEY is not set', async () => {
    vi.stubEnv('RESEND_API_KEY', '');

    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(
      buildRequest({ name: 'No Email', email: 'noemail@test.com' }),
    );

    expect(res.status).toBe(200);
    // Resend send should not have been called
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('trims whitespace from name', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    await POST(buildRequest({ name: '  Jane Doe  ', email: 'jane@test.com' }));

    // Insert should be called with trimmed name
    expect(mockChain.insert).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Jane Doe' }),
    );
  });

  it('uses "your business" as companyName fallback in email template', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(
      buildRequest({ name: 'Zoe', email: 'zoe@test.com' }),
    );

    expect(res.status).toBe(200);
    // Email subject should use fallback
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Ideas for your business',
      }),
    );
  });

  it('sends email with correct from/to for new leads', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(
      buildRequest({
        name: 'Link Test',
        email: 'link@test.com',
        profile: { companyName: 'LinkCo' },
      }),
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);

    // Verify email was sent with correct addresses
    expect(mockSend).toHaveBeenCalledTimes(1);
    const sendArgs = mockSend.mock.calls[0][0];
    expect(sendArgs.from).toBe('Boots <boots@agentboots.ai>');
    expect(sendArgs.to).toBe('link@test.com');
    expect(sendArgs.subject).toBe('Ideas for LinkCo');
  });

  it('passes correct rate limit arguments', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    const req = new NextRequest('http://localhost:3000/api/public/leads', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '1.2.3.4, 5.6.7.8',
      },
      body: JSON.stringify({ name: 'Test', email: 'test@test.com' }),
    });

    await POST(req);

    // Should extract first IP from x-forwarded-for
    expect(mockCheckRateLimit).toHaveBeenCalledWith(
      '1.2.3.4',
      'leads',
      expect.objectContaining({ max: 10 }),
    );
  });
});
