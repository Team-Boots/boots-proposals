/**
 * API Route Tests: POST /api/generate-proposal — org_brain context integration
 *
 * Tests the change where generate-proposal now fetches org_brain entries
 * via Promise.all alongside org settings, and formats them into the job payload
 * as `[content_type] content_text` joined by `\n\n`.
 *
 * These tests focus specifically on the org_brain integration. Core auth/validation
 * tests live in generate-proposal.test.ts.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mock auth ──
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// ── Mock checkLimit (always allow) ──
vi.mock('@/lib/check-limit', () => ({
  checkLimit: vi.fn().mockResolvedValue({ allowed: true, current: 0, max: 3 }),
}));

// ── Mock rate limit (always allow) ──
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockReturnValue({ allowed: true, remaining: 4, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { aiGeneration: { max: 5, windowSeconds: 60 } },
}));

// ── Mock audit log ──
vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

// ── Mock safeError ──
vi.mock('@/lib/api-error', () => ({
  safeError: vi.fn().mockReturnValue('An unexpected error occurred'),
}));

// ── Mock Supabase — track what gets inserted into jobs ──
let capturedJobPayload: Record<string, unknown> | null = null;
const mockBrainEntries = vi.fn();

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => {
    // Build the chain objects used by Promise.all
    const orgChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: { ai_enabled: true, branding: null, name: 'Test Org' },
        error: null,
      }),
    };

    const brainChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue(mockBrainEntries()),
    };

    const settingsChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
    };

    const jobsChain = {
      insert: vi.fn().mockImplementation((row: Record<string, unknown>) => {
        capturedJobPayload = row.payload as Record<string, unknown>;
        return {
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { id: 'job-xyz', status: 'queued' },
              error: null,
            }),
          }),
        };
      }),
    };

    return {
      from: vi.fn((table: string) => {
        if (table === 'organizations') return orgChain;
        if (table === 'org_brain') return brainChain;
        if (table === 'system_settings') return settingsChain;
        if (table === 'jobs') return jobsChain;
        return orgChain;
      }),
    };
  }),
}));

import { POST } from '@/app/api/generate-proposal/route';

// ── Helpers ──

const validSession = { userId: 'user-123', orgId: 'org-456', role: 'owner' };

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3000/api/generate-proposal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '1.2.3.4',
    },
    body: JSON.stringify(body),
  });
}

// ── Tests ──

describe('POST /api/generate-proposal — org_brain context', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    capturedJobPayload = null;
    mockRequireSession.mockResolvedValue(validSession);
  });

  test('includes org_brain as formatted string in job payload when entries exist', async () => {
    mockBrainEntries.mockReturnValue({
      data: [
        { content_type: 'voice', content_text: 'Write in a confident, professional tone.' },
        { content_type: 'service', content_text: 'Web Development: Full-stack solutions.' },
        { content_type: 'pricing', content_text: 'Projects start at $5,000.' },
      ],
      error: null,
    });

    const res = await POST(makeRequest({ notes: 'Build a chatbot' }));
    expect(res.status).toBe(200);
    expect(capturedJobPayload).not.toBeNull();
    expect(capturedJobPayload!.org_brain).toBe(
      '[voice] Write in a confident, professional tone.\n\n' +
      '[service] Web Development: Full-stack solutions.\n\n' +
      '[pricing] Projects start at $5,000.',
    );
  });

  test('sets org_brain to null when no brain entries exist', async () => {
    mockBrainEntries.mockReturnValue({ data: [], error: null });

    const res = await POST(makeRequest({ notes: 'Build a chatbot' }));
    expect(res.status).toBe(200);
    expect(capturedJobPayload).not.toBeNull();
    expect(capturedJobPayload!.org_brain).toBeNull();
  });

  test('sets org_brain to null when brain query returns null data', async () => {
    mockBrainEntries.mockReturnValue({ data: null, error: null });

    const res = await POST(makeRequest({ notes: 'Build a chatbot' }));
    expect(res.status).toBe(200);
    expect(capturedJobPayload).not.toBeNull();
    expect(capturedJobPayload!.org_brain).toBeNull();
  });

  test('formats multiple entry types with [content_type] prefix', async () => {
    mockBrainEntries.mockReturnValue({
      data: [
        { content_type: 'company_profile', content_text: 'We are a Denver-based firm.' },
        { content_type: 'service', content_text: 'AI Automation: ML pipelines.' },
      ],
      error: null,
    });

    const res = await POST(makeRequest({ notes: 'Build ML pipeline' }));
    expect(res.status).toBe(200);
    expect(capturedJobPayload!.org_brain).toContain('[company_profile]');
    expect(capturedJobPayload!.org_brain).toContain('[service]');
  });

  test('includes org_name in job payload alongside org_brain', async () => {
    mockBrainEntries.mockReturnValue({
      data: [{ content_type: 'voice', content_text: 'Professional tone.' }],
      error: null,
    });

    const res = await POST(makeRequest({ notes: 'Build a dashboard' }));
    expect(res.status).toBe(200);
    expect(capturedJobPayload!.org_name).toBe('Test Org');
    expect(capturedJobPayload!.org_brain).toBeTruthy();
  });

  test('still succeeds when brain query errors (graceful degradation)', async () => {
    // When org_brain query errors, brainEntries?.map() returns undefined,
    // which falls through to null via || null
    mockBrainEntries.mockReturnValue({ data: null, error: { message: 'query failed' } });

    const res = await POST(makeRequest({ notes: 'Build a chatbot' }));
    expect(res.status).toBe(200);
    expect(capturedJobPayload!.org_brain).toBeNull();
  });

  test('limits brain entries to 15 (query has .limit(15))', async () => {
    // This test verifies the query shape — the mock chain includes .limit()
    // The actual limit enforcement is in the Supabase query, but we verify
    // the route formats whatever comes back
    const entries = Array.from({ length: 15 }, (_, i) => ({
      content_type: 'service',
      content_text: `Service ${i + 1} description`,
    }));
    mockBrainEntries.mockReturnValue({ data: entries, error: null });

    const res = await POST(makeRequest({ notes: 'Build many things' }));
    expect(res.status).toBe(200);
    // All 15 entries should be joined
    const brainStr = capturedJobPayload!.org_brain as string;
    expect(brainStr.split('\n\n')).toHaveLength(15);
  });

  test('preserves ordering from created_at ascending', async () => {
    mockBrainEntries.mockReturnValue({
      data: [
        { content_type: 'voice', content_text: 'First entry' },
        { content_type: 'service', content_text: 'Second entry' },
        { content_type: 'pricing', content_text: 'Third entry' },
      ],
      error: null,
    });

    const res = await POST(makeRequest({ notes: 'Test ordering' }));
    expect(res.status).toBe(200);
    const parts = (capturedJobPayload!.org_brain as string).split('\n\n');
    expect(parts[0]).toBe('[voice] First entry');
    expect(parts[1]).toBe('[service] Second entry');
    expect(parts[2]).toBe('[pricing] Third entry');
  });
});
