/**
 * API Route Tests: POST /api/brain/enrich
 *
 * Tests the brain enrichment endpoint that uses Claude Haiku to generate
 * rich org_brain entries from onboarding profile data.
 *
 * Covers: auth, rate limiting, input validation, AI call, DB save, error paths.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ──
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock rate limit ──
const mockCheckRateLimit = vi.fn();
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  RATE_LIMITS: { aiGeneration: { max: 5, windowSeconds: 60 } },
}));

// ── Mock audit log (fire-and-forget, never fails) ──
vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

// ── Mock safeError ──
vi.mock('@/lib/api-error', () => ({
  safeError: vi.fn().mockReturnValue('An unexpected error occurred'),
}));

// ── Mock Anthropic SDK ──
const mockCreate = vi.fn();
vi.mock('@anthropic-ai/sdk', () => {
  return {
    default: class MockAnthropic {
      messages = { create: mockCreate };
    },
  };
});

// ── Mock Supabase ──
const mockBrainInsert = vi.fn();
const mockOrgUpdate = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      if (table === 'org_brain') {
        return {
          insert: vi.fn().mockResolvedValue(mockBrainInsert()),
        };
      }
      if (table === 'organizations') {
        return {
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue(mockOrgUpdate()),
          }),
        };
      }
      return { insert: vi.fn().mockResolvedValue({ error: null }) };
    }),
  })),
}));

import { POST } from '@/app/api/brain/enrich/route';

// ── Helpers ──

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/brain/enrich', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '1.2.3.4',
    },
    body: JSON.stringify(body),
  });
}

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

const validBody = {
  companyName: 'Acme Plumbing',
  industry: 'Home Services',
  location: 'Denver, CO',
  services: ['Pipe Repair', 'Water Heater Install'],
  tone: 'Professional',
  differentiator: 'Same-day service',
  pricing: 'Flat rate',
};

const validEnrichmentResult = {
  services: [
    { name: 'Pipe Repair', description: 'We fix pipes.', target_audience: 'Homeowners.' },
    { name: 'Water Heater Install', description: 'We install heaters.', target_audience: 'Homeowners.' },
  ],
  company_profile: 'Acme Plumbing is a Denver-based plumbing company.',
  voice_guidance: 'Write in a professional, confident tone.',
  chatbot_instructions: 'You are the AI assistant for Acme Plumbing.',
  pricing_context: 'Acme offers flat-rate pricing for all services.',
};

function makeClaudeResponse(text: string) {
  return {
    content: [{ type: 'text', text }],
    usage: { input_tokens: 100, output_tokens: 500 },
  };
}

// ── Tests ──

describe('POST /api/brain/enrich', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue(validSession);
    mockCheckRateLimit.mockReturnValue({ allowed: true, remaining: 4, resetAt: Date.now() + 60000 });
    mockBrainInsert.mockReturnValue({ error: null });
    mockOrgUpdate.mockReturnValue({ error: null });
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(validEnrichmentResult)));
  });

  // ── Auth ──

  test('returns 401 when not authenticated', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    );
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(401);
  });

  // ── Rate limiting ──

  test('returns 429 when rate limited', async () => {
    const futureReset = Date.now() + 30000;
    mockCheckRateLimit.mockReturnValue({ allowed: false, remaining: 0, resetAt: futureReset });
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toMatch(/[Tt]oo many requests/);
    expect(res.headers.get('Retry-After')).toBeTruthy();
  });

  // ── Input validation ──

  test('returns 400 when companyName is missing', async () => {
    const body = { ...validBody, companyName: '' };
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/[Mm]issing required fields/);
  });

  test('returns 400 when industry is missing', async () => {
    const body = { ...validBody, industry: '' };
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(400);
  });

  test('accepts request when location is missing (location is optional)', async () => {
    const body = { ...validBody, location: '' };
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(201);
  });

  test('accepts request when location field is entirely omitted', async () => {
    const body = { ...validBody };
    delete (body as Record<string, unknown>).location;
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(201);
  });

  test('returns 400 when services is empty array', async () => {
    const body = { ...validBody, services: [] };
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(400);
  });

  test('returns 400 when services is not an array', async () => {
    const body = { ...validBody, services: 'Pipe Repair' };
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(400);
  });

  test('returns 400 when tone is missing', async () => {
    const body = { ...validBody, tone: '' };
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(400);
  });

  test('returns 400 for invalid JSON body', async () => {
    const req = new NextRequest('http://localhost:3000/api/brain/enrich', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '1.2.3.4',
      },
      body: 'not json',
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/[Ii]nvalid request body/);
  });

  test('accepts valid body with optional fields omitted', async () => {
    const body = {
      companyName: 'Acme',
      industry: 'Tech',
      location: 'Denver',
      services: ['Consulting'],
      tone: 'Casual',
      // differentiator and pricing are optional
    };
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(201);
  });

  // ── Happy path ──

  test('returns 201 with enrichment summary on success', async () => {
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.enriched).toBe(true);
    expect(body.services_count).toBe(2);
    expect(body.has_chatbot_instructions).toBe(true);
  });

  test('calls Claude Haiku with correct model', async () => {
    await POST(makeRequest(validBody));
    expect(mockCreate).toHaveBeenCalledOnce();
    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.model).toBe('claude-haiku-4-5-20251001');
    expect(callArgs.max_tokens).toBe(2048);
  });

  test('prompt includes all profile fields', async () => {
    await POST(makeRequest(validBody));
    const callArgs = mockCreate.mock.calls[0][0];
    const prompt = callArgs.messages[0].content;
    expect(prompt).toContain('Acme Plumbing');
    expect(prompt).toContain('Home Services');
    expect(prompt).toContain('Denver, CO');
    expect(prompt).toContain('Pipe Repair');
    expect(prompt).toContain('Water Heater Install');
    expect(prompt).toContain('Professional');
    expect(prompt).toContain('Same-day service');
    expect(prompt).toContain('Flat rate');
  });

  test('prompt omits a real location when none was provided', async () => {
    const body = { ...validBody };
    delete (body as Record<string, unknown>).location;
    await POST(makeRequest(body));
    const callArgs = mockCreate.mock.calls[0][0];
    const prompt = callArgs.messages[0].content;
    expect(prompt).toContain('(not provided — do not invent one)');
    expect(prompt).not.toContain('Denver');
  });

  // ── AI failure → template fallback (no 502; every user lands with a populated brain) ──

  test('falls back to template enrichment when Claude returns invalid JSON', async () => {
    mockCreate.mockResolvedValue(makeClaudeResponse('This is just text, not JSON'));
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.enriched).toBe(false);
    expect(body.used_fallback).toBe(true);
    expect(body.services_count).toBe(validBody.services.length);
    expect(body.has_chatbot_instructions).toBe(true);
  });

  test('falls back to template enrichment when Claude returns JSON missing required fields', async () => {
    const incomplete = { services: [], pricing_context: 'something' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(incomplete)));
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.used_fallback).toBe(true);
  });

  test('falls back to template enrichment when Claude API throws', async () => {
    mockCreate.mockRejectedValue(new Error('API overloaded'));
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.used_fallback).toBe(true);
  });

  test('handles Claude response with JSON in markdown fences', async () => {
    const fenced = '```json\n' + JSON.stringify(validEnrichmentResult) + '\n```';
    mockCreate.mockResolvedValue(makeClaudeResponse(fenced));
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(201);
  });

  // ── DB save failures ──

  test('returns 500 when org_brain insert fails', async () => {
    mockBrainInsert.mockReturnValue({ error: { message: 'insert failed' } });
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(500);
  });

  test('returns 201 even when chatbot_instructions update fails (non-fatal)', async () => {
    mockOrgUpdate.mockReturnValue({ error: { message: 'update failed' } });
    const res = await POST(makeRequest(validBody));
    // chatbot_instructions failure is non-fatal per source code line 210-212
    expect(res.status).toBe(201);
  });

  // ── Edge cases ──

  test('filters out non-string and empty services from array', async () => {
    const body = {
      ...validBody,
      services: ['Valid Service', '', 123, null, 'Another Service'],
    };
    // Should still pass validation because at least one valid string service exists
    // The validateProfile function filters to valid strings
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(201);
  });

  test('trims whitespace from all profile fields', async () => {
    const body = {
      companyName: '  Acme Plumbing  ',
      industry: '  Home Services  ',
      location: '  Denver  ',
      services: ['  Pipe Repair  '],
      tone: '  Professional  ',
      differentiator: '  Fast  ',
      pricing: '  Flat  ',
    };
    await POST(makeRequest(body));
    const callArgs = mockCreate.mock.calls[0][0];
    const prompt = callArgs.messages[0].content;
    // Trimmed values should appear in the prompt
    expect(prompt).toContain('Acme Plumbing');
    expect(prompt).not.toContain('  Acme Plumbing  ');
  });
});
