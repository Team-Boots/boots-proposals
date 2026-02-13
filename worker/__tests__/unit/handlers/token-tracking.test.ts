/**
 * Handler Tests: Token Tracking
 *
 * Verifies that all 4 handlers return the { data, tokens? } shape
 * expected by the updated index.ts pipeline.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import type { Job } from '../../../src/jobs';

// ── Mock dependencies ────────────────────────────────────────────────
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

// Mock storage for extract-text
vi.mock('../../../src/db', () => ({
  getSupabase: () => ({
    storage: {
      from: () => ({
        download: vi.fn().mockResolvedValue({
          data: new Blob(['test content']),
          error: null,
        }),
      }),
    },
  }),
}));

import { handleGenerateProposal } from '../../../src/handlers/generate-proposal';
import { handleGenerateContract } from '../../../src/handlers/generate-contract';
import { handleParseReadme } from '../../../src/handlers/parse-readme';
import { handleExtractText } from '../../../src/handlers/extract-text';

// ── Helpers ──────────────────────────────────────────────────────────
function makeJob(type: Job['job_type'], payload: Record<string, unknown>): Job {
  return {
    id: 'job-123',
    org_id: 'org-456',
    created_by: 'user-789',
    job_type: type,
    status: 'running',
    payload,
    result: null,
    error: null,
    error_code: null,
    retry_count: 0,
    max_retries: 2,
    created_at: new Date().toISOString(),
  };
}

function makeClaudeResponse(text: string, inputTokens = 1500, outputTokens = 800) {
  return {
    content: [{ type: 'text', text }],
    usage: { input_tokens: inputTokens, output_tokens: outputTokens },
  };
}

// ── Tests ────────────────────────────────────────────────────────────
describe('Handler token tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('generate-proposal handler returns { data, tokens } shape', async () => {
    const proposal = { project_name: 'Test' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(proposal)));
    const job = makeJob('generate_proposal', { notes: 'Build a dashboard' });
    const result = await handleGenerateProposal(job);
    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('tokens');
    expect(result.tokens).toEqual({ input: 1500, output: 800 });
  });

  test('generate-contract handler returns { data, tokens } shape', async () => {
    const contract = { parties: ['A', 'B'] };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(contract)));
    const job = makeJob('generate_contract', { notes: 'Create a contract' });
    const result = await handleGenerateContract(job);
    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('tokens');
    expect(result.tokens).toEqual({ input: 1500, output: 800 });
  });

  test('parse-readme handler returns { data, tokens } shape', async () => {
    const readme = { project_name: 'MyProject' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(readme)));
    const job = makeJob('parse_readme', { readme: '# MyProject\nA cool project' });
    const result = await handleParseReadme(job);
    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('tokens');
    expect(result.tokens).toEqual({ input: 1500, output: 800 });
  });

  test('extract-text handler returns { data } without tokens', async () => {
    const job = makeJob('extract_text', {
      storage_path: 'uploads/test.txt',
      filename: 'test.txt',
    });
    const result = await handleExtractText(job);
    expect(result).toHaveProperty('data');
    expect(result.tokens).toBeUndefined();
  });

  test('token values match message.usage from mock', async () => {
    const proposal = { project_name: 'Token Test' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(proposal), 2500, 1200));
    const job = makeJob('generate_proposal', { notes: 'Test tokens' });
    const result = await handleGenerateProposal(job);
    expect(result.tokens!.input).toBe(2500);
    expect(result.tokens!.output).toBe(1200);
  });

  test('handler result data field contains expected proposal fields', async () => {
    const proposal = { project_name: 'Test', client_name: 'Acme' };
    mockCreate.mockResolvedValue(makeClaudeResponse(JSON.stringify(proposal)));
    const job = makeJob('generate_proposal', { notes: 'Build something' });
    const result = await handleGenerateProposal(job);
    expect(result.data).toEqual(proposal);
  });
});
