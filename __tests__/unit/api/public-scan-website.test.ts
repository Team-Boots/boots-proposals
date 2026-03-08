/**
 * Tests for POST /api/public/scan-website
 *
 * Public (unauthenticated) website scanner endpoint.
 * Fetches a public URL, extracts business profile using Claude.
 * Validates SSRF prevention, URL normalization, and error handling.
 */
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mocks ────────────────────────────────────────────────────────────────

const mockCreate = vi.fn();
vi.mock('@anthropic-ai/sdk', () => ({
  default: class MockAnthropic {
    messages = { create: mockCreate };
  },
}));

const mockCheckRateLimit = vi.fn().mockReturnValue({
  allowed: true,
  remaining: 9,
  resetAt: Date.now() + 60000,
});
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  RATE_LIMITS: { salesChat: { max: 10, windowSeconds: 60 } },
}));

vi.mock('@/lib/api-helpers', () => ({
  parseJsonBody: vi.fn().mockImplementation(async (req: Request) => req.json()),
}));

import { POST } from '@/app/api/public/scan-website/route';

// ── Helpers ──────────────────────────────────────────────────────────────

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost/api/public/scan-website', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'x-forwarded-for': '1.2.3.4' },
  });
}

const SAMPLE_PROFILE = {
  companyName: 'Acme Corp',
  industry: 'Technology',
  services: ['web development', 'consulting'],
  tone: 'professional',
  differentiator: 'AI-powered solutions',
  location: 'Austin, TX',
};

function mockClaudeExtraction(profile: Record<string, unknown> = SAMPLE_PROFILE) {
  mockCreate.mockResolvedValue({
    content: [{ type: 'text', text: JSON.stringify(profile) }],
  });
}

// ── Tests ────────────────────────────────────────────────────────────────

describe('POST /api/public/scan-website', () => {
  const originalFetch = globalThis.fetch;
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockReturnValue({
      allowed: true,
      remaining: 9,
      resetAt: Date.now() + 60000,
    });

    // Replace global fetch with a mock for website fetching
    mockFetch = vi.fn();
    globalThis.fetch = mockFetch as unknown as typeof fetch;
  });

  afterEach(() => {
    // Restore original fetch
    globalThis.fetch = originalFetch;
  });

  // ── Validation ───────────────────────────────────────────────────────

  test('returns 400 when URL is missing', async () => {
    const req = makeRequest({});
    const res = await POST(req);

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/url/i);
  });

  test('returns 400 when URL is empty string', async () => {
    const req = makeRequest({ url: '' });
    const res = await POST(req);

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/url/i);
  });

  // ── SSRF Prevention ──────────────────────────────────────────────────

  test('returns 400 for localhost URLs', async () => {
    const req = makeRequest({ url: 'http://localhost:3000' });
    const res = await POST(req);

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/blocked/i);
    // Should never call fetch for blocked URLs
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('returns 400 for 127.0.0.1', async () => {
    const req = makeRequest({ url: 'http://127.0.0.1:8080' });
    const res = await POST(req);

    expect(res.status).toBe(400);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('returns 400 for private IP 192.168.x.x URLs', async () => {
    const req = makeRequest({ url: 'http://192.168.1.1' });
    const res = await POST(req);

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/blocked/i);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('returns 400 for private IP 10.x.x.x URLs', async () => {
    const req = makeRequest({ url: 'http://10.0.0.1' });
    const res = await POST(req);

    expect(res.status).toBe(400);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('returns 400 for private IP 172.16-31.x.x URLs', async () => {
    const req = makeRequest({ url: 'http://172.16.0.1' });
    const res = await POST(req);

    expect(res.status).toBe(400);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('returns 400 for .local hostnames', async () => {
    const req = makeRequest({ url: 'http://myapp.local' });
    const res = await POST(req);

    expect(res.status).toBe(400);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('returns 400 for .internal hostnames', async () => {
    const req = makeRequest({ url: 'http://service.internal' });
    const res = await POST(req);

    expect(res.status).toBe(400);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('returns 400 for 0.0.0.0', async () => {
    const req = makeRequest({ url: 'http://0.0.0.0' });
    const res = await POST(req);

    expect(res.status).toBe(400);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  // ── URL Normalization ────────────────────────────────────────────────

  test('prepends https:// when URL has no protocol', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve('<html><title>Acme Corp</title></html>'),
    });
    mockClaudeExtraction();

    const req = makeRequest({ url: 'example.com' });
    const res = await POST(req);

    expect(res.status).toBe(200);
    // Verify fetch was called with https://
    expect(mockFetch).toHaveBeenCalledWith(
      'https://example.com/',
      expect.objectContaining({
        headers: expect.objectContaining({
          'User-Agent': expect.stringContaining('BootsAI'),
        }),
      }),
    );
  });

  // ── Website Fetch Errors ─────────────────────────────────────────────

  test('returns 422 when website is unreachable (fetch throws)', async () => {
    mockFetch.mockRejectedValue(new Error('ECONNREFUSED'));

    const req = makeRequest({ url: 'https://nonexistent.example.com' });
    const res = await POST(req);

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/could not reach/i);
  });

  test('returns 422 when website returns non-OK status', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 404,
      text: () => Promise.resolve('Not Found'),
    });

    const req = makeRequest({ url: 'https://example.com/missing' });
    const res = await POST(req);

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toContain('HTTP 404');
  });

  test('returns 422 with timeout message when fetch aborts', async () => {
    const abortError = new Error('The operation was aborted');
    abortError.name = 'AbortError';
    mockFetch.mockRejectedValue(abortError);

    const req = makeRequest({ url: 'https://slow-site.example.com' });
    const res = await POST(req);

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/too long to respond/i);
  });

  // ── Happy Path ───────────────────────────────────────────────────────

  test('extracts a business profile from a public URL', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      text: () =>
        Promise.resolve(
          '<html><head><title>Acme Corp</title></head><body><h1>We build software</h1></body></html>'
        ),
    });
    mockClaudeExtraction();

    const req = makeRequest({ url: 'https://acmecorp.com' });
    const res = await POST(req);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.profile).toEqual(SAMPLE_PROFILE);
    expect(body.profile.companyName).toBe('Acme Corp');
    expect(body.profile.services).toEqual(['web development', 'consulting']);
  });

  test('handles Claude response wrapped in markdown code fences', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve('<html><body>Hello</body></html>'),
    });
    mockCreate.mockResolvedValue({
      content: [
        {
          type: 'text',
          text: '```json\n' + JSON.stringify(SAMPLE_PROFILE) + '\n```',
        },
      ],
    });

    const req = makeRequest({ url: 'https://example.com' });
    const res = await POST(req);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.profile.companyName).toBe('Acme Corp');
  });

  // ── Error Handling ───────────────────────────────────────────────────

  test('returns 500 when Claude API throws', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve('<html><body>Test</body></html>'),
    });
    mockCreate.mockRejectedValue(new Error('API quota exceeded'));

    const req = makeRequest({ url: 'https://example.com' });
    const res = await POST(req);

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/failed to analyze/i);
  });

  test('returns 422 when Claude returns no text block', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve('<html><body>Test</body></html>'),
    });
    mockCreate.mockResolvedValue({
      content: [],
    });

    const req = makeRequest({ url: 'https://example.com' });
    const res = await POST(req);

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/failed to analyze/i);
  });

  test('returns 429 when rate limited', async () => {
    mockCheckRateLimit.mockReturnValue({
      allowed: false,
      remaining: 0,
      resetAt: Date.now() + 30000,
    });

    const req = makeRequest({ url: 'https://example.com' });
    const res = await POST(req);

    expect(res.status).toBe(429);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  // ── Edge Cases ───────────────────────────────────────────────────────

  test('allows 172.15.x.x (not in private range 172.16-31)', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve('<html>OK</html>'),
    });
    mockClaudeExtraction();

    const req = makeRequest({ url: 'http://172.15.0.1' });
    await POST(req);

    // 172.15 is NOT private, so fetch should be called
    expect(mockFetch).toHaveBeenCalled();
  });

  test('returns 500 when Claude returns invalid JSON', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve('<html><body>Test</body></html>'),
    });
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Sorry, I cannot parse this website.' }],
    });

    const req = makeRequest({ url: 'https://example.com' });
    const res = await POST(req);

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/failed to analyze/i);
  });
});
