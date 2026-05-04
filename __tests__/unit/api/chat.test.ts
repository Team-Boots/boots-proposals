import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock auth
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// Mock rate limit
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockReturnValue({ allowed: true, remaining: 29, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { chat: { max: 30, windowSeconds: 60 } },
}));

// Mock Supabase server client
function createChain(finalValue: unknown) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockResolvedValue(finalValue);
  chain.single = vi.fn().mockResolvedValue(finalValue);
  return chain;
}

vi.mock('@/lib/supabase', () => ({
  createSupabaseServer: vi.fn(async () => ({
    from: vi.fn((_table: string) => {
      if (_table === 'organizations') {
        return createChain({ data: null, error: null });
      }
      return createChain({ data: [], error: null });
    }),
  })),
}));

// Mock boots system prompt builder
vi.mock('@/lib/prompts', () => ({
  buildBootsSystemPrompt: vi.fn(() => 'You are Boots, an AI assistant.'),
}));

// Mock parseJsonBody to pass through the request body
vi.mock('@/lib/api-helpers', () => ({
  parseJsonBody: vi.fn(async (req: Request) => req.json()),
}));

// Mock Anthropic SDK
const mockCreate = vi.fn();
vi.mock('@anthropic-ai/sdk', () => ({
  default: class MockAnthropic {
    messages = { create: mockCreate };
  },
}));

// Mock the chat tool execution helper so we don't have to wire a full Supabase chain.
const mockExecuteCreateClientAndResearch = vi.fn();
vi.mock('@/lib/client-intel/chat-tool', async () => {
  const actual = await vi.importActual<typeof import('@/lib/client-intel/chat-tool')>('@/lib/client-intel/chat-tool');
  return {
    ...actual,
    executeCreateClientAndResearch: (...args: unknown[]) =>
      mockExecuteCreateClientAndResearch(...args),
  };
});

vi.mock('@/lib/audit-log', () => ({
  writeAuditLog: vi.fn().mockResolvedValue(undefined),
}));

import { POST } from '@/app/api/chat/route';

describe('POST /api/chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({ userId: 'u1', orgId: 'org1' });
  });

  test('returns 401 if not authenticated', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );
    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({ messages: [{ role: 'user', content: 'hello' }], context: { mode: 'support' } }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  test('returns 400 if messages missing', async () => {
    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({ context: { mode: 'support' } }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  test('returns 400 if messages empty', async () => {
    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({ messages: [], context: { mode: 'support' } }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  test('calls Anthropic with correct system prompt and messages', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Hey there! How can I help?' }],
      usage: { input_tokens: 100, output_tokens: 50 },
    });

    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'hello' }],
        context: { mode: 'support', documentType: null },
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.message).toBe('Hey there! How can I help?');
    expect(mockCreate).toHaveBeenCalledOnce();

    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.system[0].text).toContain('Boots');
    expect(callArgs.system[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(callArgs.messages).toEqual([{ role: 'user', content: 'hello' }]);
  });

  test('extracts JSON from <extracted> tags in builder mode response', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Got it!\n\n<extracted>\n{"clientName":"Sarah","projectType":"web_app","services":null,"budget":null,"timeline":null,"description":"bakery website"}\n</extracted>' }],
      usage: { input_tokens: 100, output_tokens: 80 },
    });

    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'proposal for sarah bakery website' }],
        context: { mode: 'builder', documentType: 'proposal' },
      }),
    });
    const res = await POST(req);
    const body = await res.json();

    expect(body.message).toBe('Got it!');
    expect(body.extracted.clientName).toBe('Sarah');
    expect(body.extracted.projectType).toBe('web_app');
  });

  test('passes create_client_and_research tool when mode is support', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Hi there!' }],
      stop_reason: 'end_turn',
      usage: { input_tokens: 10, output_tokens: 5 },
    });

    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'hello' }],
        context: { mode: 'support', documentType: null },
      }),
    });
    await POST(req);
    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.tools).toBeDefined();
    expect(callArgs.tools).toHaveLength(1);
    expect(callArgs.tools[0].name).toBe('create_client_and_research');
  });

  test('does not pass tools when mode is builder', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'OK' }],
      stop_reason: 'end_turn',
      usage: { input_tokens: 10, output_tokens: 5 },
    });

    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'hello' }],
        context: { mode: 'builder', documentType: 'proposal' },
      }),
    });
    await POST(req);
    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.tools).toBeUndefined();
  });

  test('executes tool and returns dispatch metadata when stop_reason is tool_use', async () => {
    // First call: tool_use
    mockCreate.mockResolvedValueOnce({
      stop_reason: 'tool_use',
      content: [
        {
          type: 'tool_use',
          id: 'tu-1',
          name: 'create_client_and_research',
          input: { client_name: 'Globex' },
        },
      ],
      usage: { input_tokens: 10, output_tokens: 5 },
    });
    // Second call: final text
    mockCreate.mockResolvedValueOnce({
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: 'Boots is on it.' }],
      usage: { input_tokens: 20, output_tokens: 10 },
    });

    mockExecuteCreateClientAndResearch.mockResolvedValue({
      status: 'dispatched',
      clientId: 'c-new',
      clientName: 'Globex',
      runId: 'r-new',
    });

    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'send a proposal to Globex' }],
        context: { mode: 'support', documentType: null },
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(mockExecuteCreateClientAndResearch).toHaveBeenCalledOnce();
    expect(body.dispatch).toEqual({
      status: 'dispatched',
      clientId: 'c-new',
      clientName: 'Globex',
      runId: 'r-new',
    });
    expect(body.message).toBe('Boots is on it.');
    // Two messages.create calls — initial + post-tool
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  test('returns dispatch with status="exists" when tool finds an existing client', async () => {
    mockCreate.mockResolvedValueOnce({
      stop_reason: 'tool_use',
      content: [
        {
          type: 'tool_use',
          id: 'tu-1',
          name: 'create_client_and_research',
          input: { client_name: 'acme' },
        },
      ],
      usage: { input_tokens: 10, output_tokens: 5 },
    });
    mockCreate.mockResolvedValueOnce({
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: 'Already have it.' }],
      usage: { input_tokens: 20, output_tokens: 10 },
    });

    mockExecuteCreateClientAndResearch.mockResolvedValue({
      status: 'exists',
      clientId: 'c-existing',
      clientName: 'Acme Corp',
    });

    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'proposal for acme' }],
        context: { mode: 'support', documentType: null },
      }),
    });
    const res = await POST(req);
    const body = await res.json();
    expect(body.dispatch).toEqual({
      status: 'exists',
      clientId: 'c-existing',
      clientName: 'Acme Corp',
    });
  });

  test('detects generate action from extracted JSON', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Building it now!\n\n<extracted>\n{"clientName":"Sarah","projectType":"web_app","services":["website"],"budget":"5k_15k","timeline":"1_3_months","description":"bakery website","action":"generate"}\n</extracted>' }],
      usage: { input_tokens: 100, output_tokens: 80 },
    });

    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'build it' }],
        context: { mode: 'builder', documentType: 'proposal' },
      }),
    });
    const res = await POST(req);
    const body = await res.json();

    expect(body.action).toBe('generate');
  });
});
