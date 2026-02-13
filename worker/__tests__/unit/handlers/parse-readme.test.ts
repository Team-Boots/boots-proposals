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

import { handleParseReadme } from '../../../src/handlers/parse-readme';
import { isJobCancelled } from '../../../src/kill-switch';

function makeJob(payload: Record<string, unknown>): Job {
  return {
    id: 'job-456',
    org_id: 'org-789',
    created_by: 'user-abc',
    job_type: 'parse_readme',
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

describe('handleParseReadme', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isJobCancelled).mockResolvedValue(false);
  });

  test('throws when readme is missing', async () => {
    const job = makeJob({});
    await expect(handleParseReadme(job)).rejects.toThrow('Missing readme in job payload');
  });

  test('throws when job is cancelled', async () => {
    vi.mocked(isJobCancelled).mockResolvedValue(true);
    const job = makeJob({ readme: '# My Project' });
    await expect(handleParseReadme(job)).rejects.toThrow('Job cancelled before processing');
  });

  test('returns parsed JSON from Claude response', async () => {
    const proposalData = { project_name: 'Readme Project', features: { intro: 'test', items: [] } };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(proposalData)));

    const job = makeJob({ readme: '# My Project\n\nA cool project' });
    const result = await handleParseReadme(job);
    expect(result.data).toEqual(proposalData);
  });

  test('throws when Claude returns malformed response', async () => {
    mockCreate.mockResolvedValue(makeClaudeResponse('Sorry, I cannot parse this README.'));
    const job = makeJob({ readme: '# Project' });
    await expect(handleParseReadme(job)).rejects.toThrow('Failed to extract valid JSON');
  });
});
