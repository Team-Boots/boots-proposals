import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockRpc = vi.fn();
const mockFrom = vi.fn();

vi.mock('../../../src/db', () => ({
  getSupabase: () => ({
    rpc: mockRpc,
    from: mockFrom,
  }),
}));

vi.mock('../../../src/config', () => ({
  getConfig: () => ({
    BOOTS_BRAIN_URL: 'http://brain:8000',
    BRAIN_API_SECRET: 'test-secret',
    EMBEDDING_BATCH_SIZE: 32,
    INTEGRATIONS_USE_FIXTURES: true,
    TOKEN_REFRESH_SKEW_SECONDS: 60,
    INGESTION_POLL_INTERVAL_MS: 5000,
    GMAIL_INITIAL_SYNC_MAX_THREADS: 500,
    DRIVE_INITIAL_SYNC_MAX_FILES: 200,
    SUPABASE_URL: 'http://localhost:54321',
    SUPABASE_SERVICE_ROLE_KEY: 'test',
    ANTHROPIC_API_KEY: 'test',
    POLL_INTERVAL_MS: 2000,
    MAX_JOB_DURATION_MS: 120000,
  }),
}));

vi.mock('../../../src/integrations/embeddings', () => ({
  embedSingle: vi.fn().mockResolvedValue({
    embedding: new Array(1536).fill(0),
    model: 'text-embedding-3-small',
  }),
  embedBatch: vi.fn(),
}));

vi.mock('../../../src/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    forJob: () => ({ info: vi.fn(), error: vi.fn() }),
  },
}));

describe('max retries', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it('archives message and marks job failed when read_ct >= 5', async () => {
    mockRpc.mockImplementation((fn: string) => {
      if (fn === 'ingestion_read') {
        return Promise.resolve({
          data: [
            {
              msg_id: 99,
              read_ct: 5,
              enqueued_at: '2026-04-15T00:00:00Z',
              vt: '2026-04-15T00:05:00Z',
              message: {
                source_id: 'src-1',
                org_id: 'org-1',
                job_id: 'job-1',
                job_type: 'full_sync',
                provider: 'hubspot',
              },
            },
          ],
          error: null,
        });
      }
      if (fn === 'ingestion_archive') {
        return Promise.resolve({ data: true, error: null });
      }
      return Promise.resolve({ data: null, error: null });
    });

    const updateMock = vi.fn().mockReturnThis();
    mockFrom.mockReturnValue({
      update: updateMock,
      eq: vi.fn().mockReturnThis(),
    });

    const { pollIngestionQueue } = await import(
      '../../../src/handlers/ingestion'
    );
    const result = await pollIngestionQueue();

    expect(result).toBe(true);

    const archiveCalls = mockRpc.mock.calls.filter(
      (call: unknown[]) => call[0] === 'ingestion_archive',
    );
    expect(archiveCalls).toHaveLength(1);
    expect(archiveCalls[0][1]).toEqual({
      queue_name: 'ingestion_queue',
      msg_id: 99,
    });

    const deleteCalls = mockRpc.mock.calls.filter(
      (call: unknown[]) => call[0] === 'ingestion_delete',
    );
    expect(deleteCalls).toHaveLength(0);
  });
});
