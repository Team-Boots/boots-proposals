import { describe, test, expect, vi, beforeEach } from 'vitest';
import type { Job } from '../../../src/jobs';

// Mock dependencies (same pattern as generate-proposal.test.ts)
vi.mock('../../../src/config', () => ({
  getConfig: () => ({ ANTHROPIC_API_KEY: 'test-key' }),
}));

vi.mock('../../../src/kill-switch', () => ({
  isJobCancelled: vi.fn().mockResolvedValue(false),
}));

vi.mock('../../../src/logger', () => ({
  logger: {
    forJob: () => ({
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    }),
  },
}));

const mockCreate = vi.fn();
vi.mock('@anthropic-ai/sdk', () => {
  return {
    default: class MockAnthropic {
      messages = { create: mockCreate };
    },
  };
});

import { handleGenerateContract } from '../../../src/handlers/generate-contract';
import { isJobCancelled } from '../../../src/kill-switch';

// ── Helpers ──────────────────────────────────────────────────────────
function makeJob(payload: Record<string, unknown>): Job {
  return {
    id: 'job-123',
    org_id: 'org-456',
    created_by: 'user-789',
    job_type: 'generate_contract',
    status: 'running',
    payload,
    result: null,
    error: null,
    created_at: new Date().toISOString(),
  };
}

function makeClaudeResponse(text: string) {
  return {
    content: [{ type: 'text', text }],
    usage: { input_tokens: 100, output_tokens: 200 },
  };
}

// ── Tests ────────────────────────────────────────────────────────────
describe('handleGenerateContract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isJobCancelled).mockResolvedValue(false);
  });

  test('calls Anthropic with contract system prompt', async () => {
    const contract = { title: 'Test Agreement', client_name: 'Acme' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(contract)));

    const job = makeJob({ notes: 'Build a chatbot for customer support' });
    await handleGenerateContract(job);

    expect(mockCreate).toHaveBeenCalledOnce();
    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.system[0].text).toContain('contract writer');
    expect(callArgs.system[0].text).toContain('services agreement');
  });

  test('injects org branding into prompt', async () => {
    const contract = { title: 'Test', governing_state: 'Texas' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(contract)));

    const job = makeJob({
      notes: 'Build something',
      org_branding: {
        companyName: 'Texas AI Co',
        contract: { governingState: 'Texas', revisionRounds: 5 },
      },
    });
    await handleGenerateContract(job);

    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.system[0].text).toContain('Texas AI Co');
    expect(callArgs.system[0].text).toContain('Texas');
    expect(callArgs.system[0].text).toContain('5');
  });

  test('returns parsed contract JSON on success', async () => {
    const contract = {
      title: 'AI Services Agreement',
      project_name: 'Chatbot',
      client_name: 'Acme Corp',
      total_value: '$15,000',
      governing_state: 'Illinois',
    };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(contract)));

    const job = makeJob({ notes: 'Build an AI chatbot' });
    const result = await handleGenerateContract(job);

    expect(result.data).toEqual(contract);
    expect(result.data).toHaveProperty('title');
    expect(result.data).toHaveProperty('governing_state');
  });

  test('throws on missing notes', async () => {
    const job = makeJob({});
    await expect(handleGenerateContract(job)).rejects.toThrow('Missing notes in job payload');
  });

  test('respects job cancellation', async () => {
    vi.mocked(isJobCancelled).mockResolvedValue(true);
    const job = makeJob({ notes: 'Some notes' });
    await expect(handleGenerateContract(job)).rejects.toThrow('Job cancelled before processing');
  });

  test('handles malformed Claude response', async () => {
    mockCreate.mockResolvedValue(makeClaudeResponse('This is not JSON, just plain text about contracts.'));
    const job = makeJob({ notes: 'Some notes' });
    await expect(handleGenerateContract(job)).rejects.toThrow();
  });
});
