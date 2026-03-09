import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mocks ──────────────────────────────────────────────────────────────

// Stub env vars before any module loads
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://test.supabase.co');
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key');
vi.stubEnv('BOOTS_LEAD_ORG_ID', 'org-uuid-123');
vi.stubEnv('RESEND_API_KEY', 'test-resend-key');

// Mock rate-limit — always allow
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockReturnValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { salesChat: { max: 10, windowSeconds: 60 } },
}));

// Build a chainable Supabase mock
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

// Mock Resend
const mockSend = vi.fn().mockResolvedValue({ id: 'email-123' });
vi.mock('resend', () => {
  return {
    Resend: class MockResend {
      emails = { send: mockSend };
    },
  };
});

// ── Helpers ────────────────────────────────────────────────────────────

function buildRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/public/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// ── Tests ──────────────────────────────────────────────────────────────

describe('POST /api/public/leads', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: no existing lead, insert succeeds
    mockChain = createChainableMock({ data: null, error: null });
    // Override insert -> select -> single to return a new lead id
    const insertChain = createChainableMock({ data: { id: 'new-lead-id' }, error: null });
    mockChain.insert = vi.fn().mockReturnValue(insertChain);
    // Upsert resolves without error
    mockChain.upsert = vi.fn().mockResolvedValue({ error: null });
  });

  it('returns 400 when name is missing', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(buildRequest({ email: 'test@example.com' }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe('Name is required');
  });

  it('returns 400 when email is invalid', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(buildRequest({ name: 'Jane', email: 'not-an-email' }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe('Valid email is required');
  });

  it('creates lead and returns success on valid input', async () => {
    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(
      buildRequest({
        name: 'Jane Doe',
        email: 'jane@example.com',
        website_url: 'https://jane.com',
        profile: { companyName: 'Jane Corp', industry: 'Consulting' },
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json).not.toHaveProperty('lead_id');

    // Verify Supabase insert was called
    expect(mockChain.insert).toHaveBeenCalled();

    // Verify Resend email was sent for new leads
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'jane@example.com',
        from: 'Boots <boots@agentboots.ai>',
      }),
    );
  });

  it('still saves lead when Resend email fails', async () => {
    mockSend.mockRejectedValueOnce(new Error('Resend down'));

    const { POST } = await import('@/app/api/public/leads/route');
    const res = await POST(
      buildRequest({
        name: 'Bob Smith',
        email: 'bob@example.com',
        profile: { companyName: 'Bob LLC' },
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json).not.toHaveProperty('lead_id');

    // Insert still happened
    expect(mockChain.insert).toHaveBeenCalled();
  });
});
