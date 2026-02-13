import { describe, test, expect, vi, beforeEach } from 'vitest';
import type { Job } from '../../../src/jobs';

// Mock dependencies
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

import { handleGenerateProposal } from '../../../src/handlers/generate-proposal';
import { isJobCancelled } from '../../../src/kill-switch';

function makeJob(payload: Record<string, unknown>): Job {
  return {
    id: 'job-123',
    org_id: 'org-456',
    created_by: 'user-789',
    job_type: 'generate_proposal',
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

describe('handleGenerateProposal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isJobCancelled).mockResolvedValue(false);
  });

  test('throws when notes are missing', async () => {
    const job = makeJob({});
    await expect(handleGenerateProposal(job)).rejects.toThrow('Missing notes in job payload');
  });

  test('throws when job is cancelled', async () => {
    vi.mocked(isJobCancelled).mockResolvedValue(true);
    const job = makeJob({ notes: 'Some notes' });
    await expect(handleGenerateProposal(job)).rejects.toThrow('Job cancelled before processing');
  });

  test('returns parsed JSON from Claude response', async () => {
    const proposal = { project_name: 'Test Project', client_name: 'Test Client' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(proposal)));

    const job = makeJob({ notes: 'Build an AI chatbot' });
    const result = await handleGenerateProposal(job);
    expect(result.data).toEqual(proposal);
  });

  test('handles Claude response with JSON in fences', async () => {
    const proposal = { project_name: 'Fenced Project' };
    mockCreate.mockResolvedValue(makeClaudeResponse('```json\n' + JSON.stringify(proposal) + '\n```'));

    const job = makeJob({ notes: 'Some notes' });
    const result = await handleGenerateProposal(job);
    expect(result.data).toEqual(proposal);
  });

  test('throws when Claude returns no text block', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'tool_use', id: 'tool-1', name: 'something', input: {} }],
      usage: { input_tokens: 50, output_tokens: 0 },
    });

    const job = makeJob({ notes: 'Some notes' });
    await expect(handleGenerateProposal(job)).rejects.toThrow('No text response from Claude');
  });

  test('throws when Claude returns malformed JSON', async () => {
    mockCreate.mockResolvedValue(makeClaudeResponse('This is not JSON at all, just text.'));
    const job = makeJob({ notes: 'Some notes' });
    await expect(handleGenerateProposal(job)).rejects.toThrow('Failed to extract valid JSON');
  });

  test('calls Claude with correct model and notes', async () => {
    const proposal = { project_name: 'Test' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(proposal)));

    const job = makeJob({ notes: 'Build a dashboard for tracking metrics' });
    await handleGenerateProposal(job);

    expect(mockCreate).toHaveBeenCalledOnce();
    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.model).toBe('claude-sonnet-4-5');
    expect(callArgs.messages[0].content).toContain('Build a dashboard for tracking metrics');
  });
});
