/**
 * Tests for the leadCaptured parsing in app/api/public/chat/route.ts
 *
 * The parseSalesResponse function is not exported, so we test it indirectly
 * through the POST handler by mocking the Anthropic SDK to return controlled
 * responses containing lead_captured tags.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ── Mocks ──────────────────────────────────────────────────────────────

vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');

vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockReturnValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { salesChat: { max: 10, windowSeconds: 60 } },
}));

vi.mock('@/lib/boots-system-prompt', () => ({
  buildBootsSystemPrompt: vi.fn().mockReturnValue('system prompt'),
}));

const mockCreate = vi.fn();
vi.mock('@anthropic-ai/sdk', () => {
  return {
    default: class MockAnthropic {
      messages = { create: mockCreate };
    },
  };
});

// ── Helpers ────────────────────────────────────────────────────────────

function buildRequest(messages: Array<{ role: string; content: string }>): NextRequest {
  return new NextRequest('http://localhost:3000/api/public/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
  });
}

function mockClaudeResponse(text: string) {
  mockCreate.mockResolvedValue({
    content: [{ type: 'text', text }],
  });
}

// ── Tests ──────────────────────────────────────────────────────────────

describe('POST /api/public/chat — leadCaptured parsing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns leadCaptured when response contains valid lead_captured tag', async () => {
    mockClaudeResponse(
      'Great, I\'ll send that over! <lead_captured>{"name":"Jake","email":"jake@test.com"}</lead_captured>',
    );

    const { POST } = await import('@/app/api/public/chat/route');
    const res = await POST(buildRequest([{ role: 'user', content: 'My name is Jake, email jake@test.com' }]));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.leadCaptured).toEqual({ name: 'Jake', email: 'jake@test.com' });
    // Tag should be stripped from the clean message
    expect(json.message).not.toContain('lead_captured');
    expect(json.message).toContain("I'll send that over");
  });

  it('returns null leadCaptured when no tag present', async () => {
    mockClaudeResponse('Tell me about your business!');

    const { POST } = await import('@/app/api/public/chat/route');
    const res = await POST(buildRequest([{ role: 'user', content: 'Hi' }]));
    const json = await res.json();

    expect(json.leadCaptured).toBeNull();
  });

  it('returns null leadCaptured when tag contains invalid JSON', async () => {
    mockClaudeResponse('Here! <lead_captured>broken json</lead_captured>');

    const { POST } = await import('@/app/api/public/chat/route');
    const res = await POST(buildRequest([{ role: 'user', content: 'Hi' }]));
    const json = await res.json();

    expect(json.leadCaptured).toBeNull();
    // Tag should still be stripped from message
    expect(json.message).not.toContain('lead_captured');
  });

  it('returns null leadCaptured when JSON has name but no email', async () => {
    mockClaudeResponse('<lead_captured>{"name":"Jake"}</lead_captured> OK');

    const { POST } = await import('@/app/api/public/chat/route');
    const res = await POST(buildRequest([{ role: 'user', content: 'test' }]));
    const json = await res.json();

    expect(json.leadCaptured).toBeNull();
  });

  it('strips lead_captured tag from cleanMessage alongside other tags', async () => {
    mockClaudeResponse(
      'Nice! <extracted>{"industry":"tech"}</extracted> <lead_captured>{"name":"Jo","email":"jo@x.com"}</lead_captured> Let me help.',
    );

    const { POST } = await import('@/app/api/public/chat/route');
    const res = await POST(buildRequest([{ role: 'user', content: 'test' }]));
    const json = await res.json();

    // After stripping multiple tags, whitespace between them may vary
    expect(json.message).toMatch(/Nice!\s+Let me help\./);
    expect(json.leadCaptured).toEqual({ name: 'Jo', email: 'jo@x.com' });
    expect(json.extracted).toEqual({ industry: 'tech' });
  });

  it('returns 400 when messages array is empty', async () => {
    const { POST } = await import('@/app/api/public/chat/route');
    const res = await POST(buildRequest([]));
    expect(res.status).toBe(400);
  });

  it('returns 500 when Claude API throws', async () => {
    mockCreate.mockRejectedValue(new Error('API quota exceeded'));

    const { POST } = await import('@/app/api/public/chat/route');
    const res = await POST(buildRequest([{ role: 'user', content: 'Hi' }]));
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.error).toContain('Chat failed');
  });

  it('truncates messages to MAX_MESSAGES limit', async () => {
    mockClaudeResponse('OK');

    const messages = Array.from({ length: 25 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Message ${i}`,
    }));

    const { POST } = await import('@/app/api/public/chat/route');
    await POST(buildRequest(messages));

    // Claude should receive at most 20 messages (MAX_MESSAGES)
    const createCall = mockCreate.mock.calls[0][0];
    expect(createCall.messages.length).toBeLessThanOrEqual(20);
  });
});
