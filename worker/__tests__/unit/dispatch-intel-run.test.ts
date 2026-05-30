/**
 * Unit Tests: worker/src/lib/dispatch-intel-run.ts
 *
 * Verifies the three-step dispatch: insert client_intel_runs row,
 * insert client_intel_sources row carrying raw_text, queue collect_sources
 * job. Failure at any step throws; the caller wraps it so an extraction
 * failure here can't sink the brief itself.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

const tableCalls: { table: string; payload: Record<string, unknown> }[] = [];
const mockSingleResults: unknown[] = [];
const mockInsertResults: unknown[] = [];

vi.mock('../../src/db', () => ({
  getSupabase: () => ({
    from: (table: string) => ({
      insert: (payload: Record<string, unknown>) => {
        tableCalls.push({ table, payload });
        return {
          select: () => ({
            single: () => Promise.resolve(mockSingleResults.shift()),
          }),
          // For the jobs.insert path which does NOT chain .select().single()
          then: (resolve: (v: unknown) => void) => resolve(mockInsertResults.shift()),
        };
      },
    }),
  }),
}));

vi.mock('../../src/logger', () => ({
  logger: {
    warn: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
    forJob: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
  },
}));

import { dispatchUploadIntelRun } from '../../src/lib/dispatch-intel-run';

describe('dispatchUploadIntelRun()', () => {
  beforeEach(() => {
    tableCalls.length = 0;
    mockSingleResults.length = 0;
    mockInsertResults.length = 0;
  });

  test('happy path inserts run, source, and queues collect_sources job', async () => {
    mockSingleResults.push({ data: { id: 'run-1' }, error: null });
    mockSingleResults.push({ data: { id: 'src-1' }, error: null });
    mockInsertResults.push({ error: null });

    const result = await dispatchUploadIntelRun({
      orgId: 'org-1',
      createdBy: 'user-1',
      clientId: 'client-1',
      uploadSessionId: 'sess-1',
      rawText: 'transcript body',
    });

    expect(result).toEqual({ runId: 'run-1', sourceId: 'src-1' });
    expect(tableCalls).toHaveLength(3);
    expect(tableCalls[0].table).toBe('client_intel_runs');
    expect(tableCalls[0].payload).toMatchObject({
      org_id: 'org-1',
      client_id: 'client-1',
      status: 'pending',
      source_mode: 'upload',
      requires_approval: true,
      confidence: 0,
    });
    expect(tableCalls[1].table).toBe('client_intel_sources');
    expect(tableCalls[1].payload).toMatchObject({
      intel_run_id: 'run-1',
      source_type: 'uploaded_doc',
      source_title: 'Upload session sess-1',
      raw_text: 'transcript body',
      trust_level: 'high',
    });
    expect(tableCalls[2].table).toBe('jobs');
    expect(tableCalls[2].payload).toMatchObject({
      org_id: 'org-1',
      created_by: 'user-1',
      job_type: 'collect_sources',
      payload: { runId: 'run-1', sourcesRequested: [] },
    });
  });

  test('client_intel_runs insert error throws', async () => {
    mockSingleResults.push({ data: null, error: { message: 'fk violation' } });
    await expect(
      dispatchUploadIntelRun({
        orgId: 'org-1',
        createdBy: 'user-1',
        clientId: 'client-1',
        uploadSessionId: 'sess-1',
        rawText: 'x',
      }),
    ).rejects.toThrow(/client_intel_runs INSERT failed: fk violation/);
  });

  test('client_intel_sources insert error throws', async () => {
    mockSingleResults.push({ data: { id: 'run-1' }, error: null });
    mockSingleResults.push({ data: null, error: { message: 'check violation' } });
    await expect(
      dispatchUploadIntelRun({
        orgId: 'org-1',
        createdBy: 'user-1',
        clientId: 'client-1',
        uploadSessionId: 'sess-1',
        rawText: 'x',
      }),
    ).rejects.toThrow(/client_intel_sources INSERT failed: check violation/);
  });

  test('jobs insert error throws', async () => {
    mockSingleResults.push({ data: { id: 'run-1' }, error: null });
    mockSingleResults.push({ data: { id: 'src-1' }, error: null });
    mockInsertResults.push({ error: { message: 'job_type check' } });
    await expect(
      dispatchUploadIntelRun({
        orgId: 'org-1',
        createdBy: 'user-1',
        clientId: 'client-1',
        uploadSessionId: 'sess-1',
        rawText: 'x',
      }),
    ).rejects.toThrow(/collect_sources job INSERT failed: job_type check/);
  });
});
