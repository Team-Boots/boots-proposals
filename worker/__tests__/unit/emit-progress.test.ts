/**
 * Unit Tests: worker/src/lib/emit-progress.ts
 *
 * The emit helper INSERTs a row into public.job_events. Failures must NEVER
 * propagate — losing a narration row degrades the UI but must not fail the
 * underlying job. Tests verify swallow + warn semantics across both the
 * "Supabase returned an error" and "Supabase client threw" paths.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

const mockInsert = vi.fn();
const mockWarn = vi.fn();

vi.mock('../../src/db', () => ({
  getSupabase: () => ({
    from: () => ({
      insert: (payload: Record<string, unknown>) => {
        return mockInsert(payload);
      },
    }),
  }),
}));

vi.mock('../../src/logger', () => ({
  logger: {
    warn: (msg: string, ctx?: Record<string, unknown>) => mockWarn(msg, ctx),
    info: vi.fn(),
    error: vi.fn(),
    forJob: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
  },
}));

import { emitProgress } from '../../src/lib/emit-progress';

describe('emitProgress()', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('happy path inserts the expected row shape', async () => {
    mockInsert.mockResolvedValueOnce({ error: null });
    await emitProgress('job-1', 'org-1', 'boots', 'Got it.', null);
    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(mockInsert.mock.calls[0][0]).toEqual({
      job_id: 'job-1',
      org_id: 'org-1',
      agent: 'boots',
      message: 'Got it.',
      evidence: null,
    });
    expect(mockWarn).not.toHaveBeenCalled();
  });

  test('default evidence is null when omitted', async () => {
    mockInsert.mockResolvedValueOnce({ error: null });
    await emitProgress('job-1', 'org-1', 'researcher_extract', 'Parsing.');
    expect(mockInsert.mock.calls[0][0].evidence).toBeNull();
  });

  test('insert error is swallowed and warned, never thrown', async () => {
    mockInsert.mockResolvedValueOnce({ error: { message: 'rls violation' } });
    await expect(
      emitProgress('job-1', 'org-1', 'boots', 'Test.'),
    ).resolves.toBeUndefined();
    expect(mockWarn).toHaveBeenCalledTimes(1);
    expect(mockWarn.mock.calls[0][0]).toMatch(/insert failed/i);
    expect(mockWarn.mock.calls[0][1]).toMatchObject({
      job_id: 'job-1',
      agent: 'boots',
      error: 'rls violation',
    });
  });

  test('thrown exception in supabase client is swallowed and warned', async () => {
    mockInsert.mockImplementationOnce(() => {
      throw new Error('connection refused');
    });
    await expect(
      emitProgress('job-1', 'org-1', 'boots', 'Test.'),
    ).resolves.toBeUndefined();
    expect(mockWarn).toHaveBeenCalledTimes(1);
    expect(mockWarn.mock.calls[0][0]).toMatch(/threw/i);
    expect(mockWarn.mock.calls[0][1]).toMatchObject({
      job_id: 'job-1',
      agent: 'boots',
      error: 'connection refused',
    });
  });

  test('non-Error thrown value coerces to string in warn payload', async () => {
    mockInsert.mockImplementationOnce(() => {
      throw 'plain-string-failure';
    });
    await emitProgress('job-1', 'org-1', 'boots', 'Test.');
    expect(mockWarn.mock.calls[0][1]).toMatchObject({
      error: 'plain-string-failure',
    });
  });
});
