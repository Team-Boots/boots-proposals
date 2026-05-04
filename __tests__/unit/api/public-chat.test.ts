/**
 * Tests for POST /api/public/chat
 *
 * Public (unauthenticated) sales chat endpoint.
 * Validates message parsing, rate limiting, and structured tag extraction
 * (<extracted>, <cards>, <demo>) from Claude responses.
 */
import { describe, test, expect, vi, beforeEach } from 'vitest';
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

vi.mock('@/lib/prompts', () => ({
  buildBootsSystemPrompt: vi.fn().mockReturnValue('You are Boots, the AI sales assistant.'),
}));

import { POST } from '@/app/api/public/chat/route';

// ── Helpers ──────────────────────────────────────────────────────────────

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost/api/public/chat', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'x-forwarded-for': '1.2.3.4' },
  });
}

function mockClaudeResponse(text: string) {
  mockCreate.mockResolvedValue({
    content: [{ type: 'text', text }],
  });
}

// ── Tests ────────────────────────────────────────────────────────────────

describe('POST /api/public/chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockReturnValue({
      allowed: true,
      remaining: 9,
      resetAt: Date.now() + 60000,
    });
  });

  // ── Validation ───────────────────────────────────────────────────────

  test('returns 400 when messages array is empty', async () => {
    const req = makeRequest({ messages: [] });
    const res = await POST(req);
    expect(res.status).toBe(400);

    const body = await res.json();
    expect(body.error).toMatch(/messages/i);
  });

  test('returns 400 when messages field is missing', async () => {
    const req = makeRequest({});
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  // ── Rate Limiting ────────────────────────────────────────────────────

  test('returns 429 when rate limited', async () => {
    mockCheckRateLimit.mockReturnValue({
      allowed: false,
      remaining: 0,
      resetAt: Date.now() + 30000,
    });

    const req = makeRequest({ messages: [{ role: 'user', content: 'hi' }] });
    const res = await POST(req);

    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toMatch(/too many requests/i);
    expect(res.headers.get('Retry-After')).toBeTruthy();
  });

  // ── Happy Path ───────────────────────────────────────────────────────

  test('returns a chat response without requiring auth', async () => {
    mockClaudeResponse('Hey! Welcome to Boots.');

    const req = makeRequest({
      messages: [{ role: 'user', content: 'Tell me about Boots' }],
    });
    const res = await POST(req);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.message).toBe('Hey! Welcome to Boots.');
    expect(body.extracted).toBeNull();
    expect(body.action).toBeNull();
    expect(body.cards).toBeNull();
    expect(body.demoTrigger).toBeNull();

    // Verify Anthropic was called with the right params
    expect(mockCreate).toHaveBeenCalledOnce();
    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.system[0].text).toContain('Boots');
    expect(callArgs.system[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(callArgs.messages).toEqual([{ role: 'user', content: 'Tell me about Boots' }]);
  });

  // ── Tag Parsing ──────────────────────────────────────────────────────

  test('parses <demo> tags from response into demoTrigger field', async () => {
    mockClaudeResponse(
      'Let me show you how proposals work!\n\n<demo>proposal_walkthrough</demo>'
    );

    const req = makeRequest({
      messages: [{ role: 'user', content: 'show me a demo' }],
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.demoTrigger).toBe('proposal_walkthrough');
    expect(body.message).toBe('Let me show you how proposals work!');
  });

  test('parses <extracted> tags with action field', async () => {
    const extractedJson = JSON.stringify({
      companyName: 'Acme Corp',
      industry: 'consulting',
      action: 'scan_complete',
    });
    mockClaudeResponse(
      `Great, I found your info!\n\n<extracted>${extractedJson}</extracted>`
    );

    const req = makeRequest({
      messages: [{ role: 'user', content: 'my website is acme.com' }],
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.action).toBe('scan_complete');
    expect(body.extracted).toEqual({
      companyName: 'Acme Corp',
      industry: 'consulting',
    });
    // action should be removed from extracted
    expect(body.extracted).not.toHaveProperty('action');
  });

  test('parses <cards> tags into cards array', async () => {
    const cardsJson = JSON.stringify([
      { icon: 'zap', label: 'Fast', value: '24hr turnaround', description: 'Quick delivery' },
      { icon: 'shield', label: 'Secure', value: 'SOC2 compliant' },
    ]);
    mockClaudeResponse(
      `Here are the key features:\n\n<cards>${cardsJson}</cards>`
    );

    const req = makeRequest({
      messages: [{ role: 'user', content: 'what features do you offer?' }],
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.cards).toHaveLength(2);
    expect(body.cards[0].label).toBe('Fast');
    expect(body.cards[1].label).toBe('Secure');
  });

  test('strips all tags from the clean message', async () => {
    const extractedJson = JSON.stringify({ companyName: 'Test', action: 'update' });
    const cardsJson = JSON.stringify([{ icon: 'star', label: 'A', value: 'B' }]);
    mockClaudeResponse(
      `Here is your info!\n\n<extracted>${extractedJson}</extracted>\n<cards>${cardsJson}</cards>\n<demo>show_pricing</demo>`
    );

    const req = makeRequest({
      messages: [{ role: 'user', content: 'everything' }],
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.message).toBe('Here is your info!');
    expect(body.message).not.toContain('<extracted>');
    expect(body.message).not.toContain('<cards>');
    expect(body.message).not.toContain('<demo>');
  });

  // ── Edge Cases ───────────────────────────────────────────────────────

  test('handles malformed JSON in <extracted> tags gracefully', async () => {
    mockClaudeResponse(
      'Here you go.\n\n<extracted>not valid json</extracted>'
    );

    const req = makeRequest({
      messages: [{ role: 'user', content: 'hi' }],
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.extracted).toBeNull();
    expect(body.action).toBeNull();
    expect(body.message).toBe('Here you go.');
  });

  test('handles malformed JSON in <cards> tags gracefully', async () => {
    mockClaudeResponse(
      'Check these out.\n\n<cards>[invalid}</cards>'
    );

    const req = makeRequest({
      messages: [{ role: 'user', content: 'hi' }],
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.cards).toBeNull();
    expect(body.message).toBe('Check these out.');
  });

  test('returns extracted as null when extracted JSON has only action field', async () => {
    mockClaudeResponse(
      'Done!\n\n<extracted>{"action":"navigate"}</extracted>'
    );

    const req = makeRequest({
      messages: [{ role: 'user', content: 'go' }],
    });
    const res = await POST(req);
    const body = await res.json();

    expect(body.action).toBe('navigate');
    expect(body.extracted).toBeNull();
  });

  test('returns 500 when Claude API throws an error', async () => {
    mockCreate.mockRejectedValue(new Error('API key invalid'));

    const req = makeRequest({
      messages: [{ role: 'user', content: 'hello' }],
    });
    const res = await POST(req);

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/chat failed/i);
  });

  test('truncates messages to MAX_MESSAGES (20) to prevent abuse', async () => {
    mockClaudeResponse('OK');

    const messages = Array.from({ length: 25 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `message ${i}`,
    }));

    const req = makeRequest({ messages });
    await POST(req);

    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.messages).toHaveLength(20);
    // Should keep the last 20, not the first 20
    expect(callArgs.messages[0].content).toBe('message 5');
  });

  test('passes extractedProfile to system prompt builder', async () => {
    const { buildBootsSystemPrompt } = await import('@/lib/prompts');
    mockClaudeResponse('Got it!');

    const profile = { companyName: 'Acme', industry: 'tech' };
    const req = makeRequest({
      messages: [{ role: 'user', content: 'hi' }],
      extractedProfile: profile,
    });
    await POST(req);

    expect(buildBootsSystemPrompt).toHaveBeenCalledWith({
      mode: 'sales',
      documentType: null,
      extractedProfile: profile,
    });
  });
});
