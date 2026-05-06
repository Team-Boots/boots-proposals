import { describe, test, expect, vi, beforeEach } from 'vitest';
import type { Job } from '../../../src/jobs';

const mockSelectChain = vi.fn();
const mockDownload = vi.fn();
vi.mock('../../../src/db', () => ({
  getSupabase: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            order: () => mockSelectChain(),
          }),
        }),
      }),
    }),
    storage: {
      from: () => ({ download: mockDownload }),
    },
  }),
}));

vi.mock('../../../src/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    forJob: () => ({
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    }),
  },
}));

// emit-progress writes to job_events; mock to a no-op so this handler test
// stays focused on extraction logic, not narration delivery. The helper has
// its own dedicated unit tests in __tests__/unit/emit-progress.test.ts.
vi.mock('../../../src/lib/emit-progress', () => ({
  emitProgress: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../../src/config', () => ({
  getConfig: () => ({ ANTHROPIC_API_KEY: 'test-key' }),
}));

vi.mock('../../../src/lib/parse-document', () => ({
  parseDocument: vi.fn().mockResolvedValue({
    filename: 'transcript.txt',
    text: 'Acme Dental wants a marketing site, budget around 25k, kickoff in May.',
  }),
}));

const successfulBrief = {
  clientName: { value: 'Acme Dental', status: 'found', evidence: 'transcript.txt line 1' },
  primaryContact: { value: '', status: 'missing', evidence: null },
  projectGoal: { value: 'Marketing site', status: 'found', evidence: 'transcript.txt' },
  painPoints: { value: ['outdated site'], status: 'inferred', evidence: 'transcript.txt' },
  deliverables: { value: [], status: 'missing', evidence: null },
  budgetSignal: { value: '~$25k', status: 'inferred', evidence: 'transcript.txt' },
  timeline: { value: 'Kickoff in May', status: 'found', evidence: 'transcript.txt' },
  pricingModel: { value: '', status: 'missing', evidence: null },
  approvalTerms: { value: '', status: 'missing', evidence: null },
};

const mockMessagesCreate = vi.fn().mockResolvedValue({
  content: [{ type: 'tool_use', name: 'submit_deal_brief', input: successfulBrief }],
  usage: { input_tokens: 100, output_tokens: 50 },
});
vi.mock('@anthropic-ai/sdk', () => ({
  default: class MockAnthropic {
    messages = { create: (...args: unknown[]) => mockMessagesCreate(...args) };
  },
}));

import { handleExtractDealBrief } from '../../../src/handlers/extract-deal-brief';

function makeJob(payload: Record<string, unknown>): Job {
  return {
    id: 'job-1',
    org_id: 'org-1',
    created_by: 'user-1',
    job_type: 'extract_deal_brief',
    status: 'running',
    payload,
    result: null,
    error: null,
    error_code: null,
    retry_count: 0,
    max_retries: 0,
    created_at: new Date().toISOString(),
  };
}

function blobOf(content: string): Blob {
  return new Blob([content], { type: 'text/plain' });
}

describe('handleExtractDealBrief', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMessagesCreate.mockResolvedValue({
      content: [{ type: 'tool_use', name: 'submit_deal_brief', input: successfulBrief }],
      usage: { input_tokens: 100, output_tokens: 50 },
    });
  });

  test('throws when uploadSessionId is missing', async () => {
    await expect(handleExtractDealBrief(makeJob({}))).rejects.toThrow('Missing uploadSessionId');
  });

  test('throws when no uploads found for session', async () => {
    mockSelectChain.mockResolvedValue({ data: [], error: null });
    await expect(
      handleExtractDealBrief(makeJob({ uploadSessionId: 'session-1' })),
    ).rejects.toThrow('No uploads found for session');
  });

  test('throws when proposal_uploads query errors', async () => {
    mockSelectChain.mockResolvedValue({ data: null, error: { message: 'rls' } });
    await expect(
      handleExtractDealBrief(makeJob({ uploadSessionId: 'session-1' })),
    ).rejects.toThrow('Failed to load uploads');
  });

  test('throws when all parses fail', async () => {
    mockSelectChain.mockResolvedValue({
      data: [
        {
          id: 'u1',
          storage_key: 'org-1/proposals/session-1/file.txt',
          filename: 'file.txt',
          mime_type: 'text/plain',
          byte_size: 100,
        },
      ],
      error: null,
    });
    mockDownload.mockResolvedValue({ data: null, error: { message: 'gone' } });
    await expect(
      handleExtractDealBrief(makeJob({ uploadSessionId: 'session-1' })),
    ).rejects.toThrow('Could not parse any uploaded files');
  });

  test('returns brief on happy path with token counts', async () => {
    mockSelectChain.mockResolvedValue({
      data: [
        {
          id: 'u1',
          storage_key: 'org-1/proposals/session-1/transcript.txt',
          filename: 'transcript.txt',
          mime_type: 'text/plain',
          byte_size: 100,
        },
      ],
      error: null,
    });
    mockDownload.mockResolvedValue({ data: blobOf('discovery call notes'), error: null });

    const result = await handleExtractDealBrief(
      makeJob({ uploadSessionId: 'session-1' }),
    );
    expect(result.data.brief).toEqual(successfulBrief);
    expect(result.data.uploadSessionId).toBe('session-1');
    expect(result.data.filesParsed).toBe(1);
    expect(result.data.filesFailed).toBe(0);
    expect(result.tokens).toEqual({ input: 100, output: 50 });
  });

  test('throws when Anthropic returns no tool_use block', async () => {
    mockSelectChain.mockResolvedValue({
      data: [
        {
          id: 'u1',
          storage_key: 'org-1/proposals/session-1/transcript.txt',
          filename: 'transcript.txt',
          mime_type: 'text/plain',
          byte_size: 100,
        },
      ],
      error: null,
    });
    mockDownload.mockResolvedValue({ data: blobOf('content'), error: null });
    mockMessagesCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'I refuse to call the tool.' }],
      usage: { input_tokens: 10, output_tokens: 5 },
    });

    await expect(
      handleExtractDealBrief(makeJob({ uploadSessionId: 'session-1' })),
    ).rejects.toThrow('did not return submit_deal_brief tool call');
  });

  test('throws when tool_use input fails schema validation', async () => {
    mockSelectChain.mockResolvedValue({
      data: [
        {
          id: 'u1',
          storage_key: 'org-1/proposals/session-1/transcript.txt',
          filename: 'transcript.txt',
          mime_type: 'text/plain',
          byte_size: 100,
        },
      ],
      error: null,
    });
    mockDownload.mockResolvedValue({ data: blobOf('content'), error: null });
    mockMessagesCreate.mockResolvedValue({
      content: [
        {
          type: 'tool_use',
          name: 'submit_deal_brief',
          input: { clientName: 'wrong shape, not an object' },
        },
      ],
      usage: { input_tokens: 10, output_tokens: 5 },
    });

    await expect(
      handleExtractDealBrief(makeJob({ uploadSessionId: 'session-1' })),
    ).rejects.toThrow('did not match expected schema');
  });
});
