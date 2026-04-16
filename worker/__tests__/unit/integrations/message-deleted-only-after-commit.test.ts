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

describe('pgmq message safety', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not delete message when processIngestionMessage throws', async () => {
    mockRpc.mockImplementation((fn: string) => {
      if (fn === 'ingestion_read') {
        return Promise.resolve({
          data: [
            {
              msg_id: 42,
              read_ct: 1,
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
      if (fn === 'ingestion_delete') {
        return Promise.resolve({ data: true, error: null });
      }
      return Promise.resolve({ data: null, error: null });
    });

    // Make the connected_sources lookup fail — this causes processIngestionMessage to throw.
    // The handler marks job as running first (via update), then does .select().single() on source.
    const updateChain = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
    };
    const selectChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    mockFrom.mockImplementation((table: string) => {
      if (table === 'ingestion_jobs') return updateChain;
      if (table === 'connected_sources') return selectChain;
      return { ...updateChain, ...selectChain };
    });

    const { pollIngestionQueue } = await import(
      '../../../src/handlers/ingestion'
    );
    await pollIngestionQueue();

    // ingestion_delete should NOT have been called (handler threw on missing source).
    const deleteCalls = mockRpc.mock.calls.filter(
      (call: unknown[]) => call[0] === 'ingestion_delete',
    );
    expect(deleteCalls).toHaveLength(0);
  });
});
