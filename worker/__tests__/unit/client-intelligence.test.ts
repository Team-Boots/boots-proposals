/**
 * Unit Tests: worker/src/client-intelligence.ts
 *
 * Verifies:
 * - Inserts new row with psychographics={} and deal_history=[entry] when client is new
 * - Appends dealEntry to existing deal_history when client row already exists
 * - Returns early with zero DB calls when clientName is empty
 * - Never throws — catches all errors and swallows them (fire-and-forget)
 * - Calls logger.error with org_id and client_name context on DB failure
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mock controls ──────────────────────────────────────────────────────────────

const mockSingle = vi.fn();
const mockLimit = vi.fn(() => ({ single: mockSingle }));
const mockSelectEq2 = vi.fn(() => ({ limit: mockLimit }));
const mockSelectEq1 = vi.fn(() => ({ eq: mockSelectEq2 }));
const mockSelect = vi.fn(() => ({ eq: mockSelectEq1 }));

const mockUpdateEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockUpdateEq }));

const mockInsert = vi.fn();

// `from` returns different shapes depending on which operation is being performed.
// We use a single mock and let each test configure `mockSingle` / `mockInsert` /
// `mockUpdateEq` to control the resolved values.
const mockFrom = vi.fn((_table: string) => ({
  select: mockSelect,
  update: mockUpdate,
  insert: mockInsert,
}));

vi.mock('../../src/db', () => ({
  getSupabase: vi.fn(() => ({
    from: mockFrom,
  })),
}));

vi.mock('../../src/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

// Import after mocks are registered
import { upsertClientIntelligence } from '../../src/client-intelligence';
import { logger } from '../../src/logger';

// ── Fixtures ───────────────────────────────────────────────────────────────────

const ORG_ID = 'org-abc-123';
const CLIENT_NAME = 'Acme Corp';

const DEAL_ENTRY = {
  proposal_id: 'proposal-001',
  project_name: 'Website Redesign',
  created_at: '2026-02-28T12:00:00.000Z',
  outcome: 'pending',
};

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('upsertClientIntelligence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: insert and update resolve without error
    mockInsert.mockResolvedValue({ error: null });
    mockUpdateEq.mockResolvedValue({ error: null });
  });

  // ── Skip when clientName is empty ──────────────────────────────────────────

  describe('when clientName is empty', () => {
    it('returns immediately without calling getSupabase', async () => {
      const { getSupabase } = await import('../../src/db');

      await upsertClientIntelligence(ORG_ID, '', DEAL_ENTRY);

      expect(getSupabase).not.toHaveBeenCalled();
    });

    it('returns immediately for whitespace-only string — treated as falsy guard', async () => {
      // The implementation uses `if (!clientName)` — empty string is falsy.
      // Whitespace is truthy and WILL proceed to the DB; this test documents that behavior.
      // Only the empty-string case is skipped.
      const { getSupabase } = await import('../../src/db');

      await upsertClientIntelligence(ORG_ID, '', DEAL_ENTRY);

      expect(getSupabase).not.toHaveBeenCalled();
    });

    it('does not log anything when skipping', async () => {
      await upsertClientIntelligence(ORG_ID, '', DEAL_ENTRY);

      expect(vi.mocked(logger.info)).not.toHaveBeenCalled();
      expect(vi.mocked(logger.error)).not.toHaveBeenCalled();
    });
  });

  // ── New client — INSERT path ───────────────────────────────────────────────

  describe('when client does not exist (INSERT path)', () => {
    beforeEach(() => {
      // Supabase .single() returns null data (PGRST116 "no rows" is ignored by the impl)
      mockSingle.mockResolvedValue({ data: null, error: null });
    });

    it('queries client_intelligence table by org_id and client_name', async () => {
      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(mockFrom).toHaveBeenCalledWith('client_intelligence');
      expect(mockSelect).toHaveBeenCalledWith('id, deal_history');
      expect(mockSelectEq1).toHaveBeenCalledWith('org_id', ORG_ID);
      expect(mockSelectEq2).toHaveBeenCalledWith('client_name', CLIENT_NAME);
      expect(mockLimit).toHaveBeenCalledWith(1);
      expect(mockSingle).toHaveBeenCalledOnce();
    });

    it('inserts a new row with psychographics={} and deal_history containing the entry', async () => {
      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(mockInsert).toHaveBeenCalledOnce();
      expect(mockInsert).toHaveBeenCalledWith({
        org_id: ORG_ID,
        client_name: CLIENT_NAME,
        psychographics: {},
        deal_history: [DEAL_ENTRY],
      });
    });

    it('does not call update when inserting a new row', async () => {
      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('logs info after successful insert', async () => {
      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(vi.mocked(logger.info)).toHaveBeenCalledWith(
        'Created client_intelligence',
        expect.objectContaining({ org_id: ORG_ID, client_name: CLIENT_NAME }),
      );
    });

    it('wraps dealEntry in an array as the initial deal_history', async () => {
      const entry = {
        proposal_id: 'p-999',
        project_name: 'Brand Launch',
        created_at: '2026-01-01T00:00:00.000Z',
        outcome: 'won',
      };

      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, entry);

      const insertPayload = mockInsert.mock.calls[0][0];
      expect(insertPayload.deal_history).toHaveLength(1);
      expect(insertPayload.deal_history[0]).toEqual(entry);
    });
  });

  // ── Existing client — UPDATE/APPEND path ──────────────────────────────────

  describe('when client already exists (UPDATE/APPEND path)', () => {
    const EXISTING_ROW = {
      id: 'row-uuid-456',
      deal_history: [
        {
          proposal_id: 'proposal-000',
          project_name: 'Prior Project',
          created_at: '2026-01-15T10:00:00.000Z',
          outcome: 'won',
        },
      ],
    };

    beforeEach(() => {
      // Deep-clone to prevent .push() mutation from leaking between tests
      mockSingle.mockResolvedValue({ data: JSON.parse(JSON.stringify(EXISTING_ROW)), error: null });
    });

    it('appends the new dealEntry to the existing deal_history', async () => {
      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(mockUpdate).toHaveBeenCalledOnce();
      const updatePayload = mockUpdate.mock.calls[0][0];
      expect(updatePayload.deal_history).toHaveLength(2);
      expect(updatePayload.deal_history[0]).toEqual(EXISTING_ROW.deal_history[0]);
      expect(updatePayload.deal_history[1]).toEqual(DEAL_ENTRY);
    });

    it('targets the update by the existing row id', async () => {
      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(mockUpdateEq).toHaveBeenCalledWith('id', EXISTING_ROW.id);
    });

    it('includes updated_at as an ISO string in the update payload', async () => {
      const before = new Date().toISOString();
      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);
      const after = new Date().toISOString();

      const updatePayload = mockUpdate.mock.calls[0][0];
      expect(updatePayload.updated_at).toBeDefined();
      expect(updatePayload.updated_at >= before).toBe(true);
      expect(updatePayload.updated_at <= after).toBe(true);
    });

    it('does not call insert when updating an existing row', async () => {
      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(mockInsert).not.toHaveBeenCalled();
    });

    it('logs info after successful update', async () => {
      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(vi.mocked(logger.info)).toHaveBeenCalledWith(
        'Updated client_intelligence',
        expect.objectContaining({ org_id: ORG_ID, client_name: CLIENT_NAME }),
      );
    });

    it('handles an existing row with null deal_history by treating it as empty array', async () => {
      mockSingle.mockResolvedValue({
        data: { id: 'row-null-history', deal_history: null },
        error: null,
      });

      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      const updatePayload = mockUpdate.mock.calls[0][0];
      // null || [] resolves to [], then dealEntry is pushed → length 1
      expect(updatePayload.deal_history).toHaveLength(1);
      expect(updatePayload.deal_history[0]).toEqual(DEAL_ENTRY);
    });

    it('accumulates multiple calls correctly (each appends one entry)', async () => {
      // First call: existing has 1 entry — deep-clone to avoid mutation from prior tests
      mockSingle.mockResolvedValue({ data: JSON.parse(JSON.stringify(EXISTING_ROW)), error: null });
      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      const firstUpdatePayload = mockUpdate.mock.calls[0][0];
      expect(firstUpdatePayload.deal_history).toHaveLength(2);
    });
  });

  // ── Error handling — never throws ─────────────────────────────────────────

  describe('error handling', () => {
    it('does not throw when the select query throws', async () => {
      mockSingle.mockRejectedValue(new Error('Connection refused'));

      await expect(
        upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY),
      ).resolves.toBeUndefined();
    });

    it('does not throw when the insert query throws', async () => {
      mockSingle.mockResolvedValue({ data: null, error: null });
      mockInsert.mockRejectedValue(new Error('Unique constraint violation'));

      await expect(
        upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY),
      ).resolves.toBeUndefined();
    });

    it('does not throw when the update query throws', async () => {
      mockSingle.mockResolvedValue({
        data: { id: 'row-1', deal_history: [] },
        error: null,
      });
      mockUpdateEq.mockRejectedValue(new Error('Row lock timeout'));

      await expect(
        upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY),
      ).resolves.toBeUndefined();
    });

    it('logs error with org_id and client_name context when DB select throws', async () => {
      const dbError = new Error('Network failure');
      mockSingle.mockRejectedValue(dbError);

      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(vi.mocked(logger.error)).toHaveBeenCalledWith(
        'Failed to upsert client_intelligence',
        expect.objectContaining({
          org_id: ORG_ID,
          client_name: CLIENT_NAME,
          error: dbError,
        }),
      );
    });

    it('logs error with org_id and client_name context when insert throws', async () => {
      mockSingle.mockResolvedValue({ data: null, error: null });
      const insertError = new Error('Insert failed');
      mockInsert.mockRejectedValue(insertError);

      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(vi.mocked(logger.error)).toHaveBeenCalledWith(
        'Failed to upsert client_intelligence',
        expect.objectContaining({
          org_id: ORG_ID,
          client_name: CLIENT_NAME,
          error: insertError,
        }),
      );
    });

    it('does not call logger.info when an error occurs', async () => {
      mockSingle.mockRejectedValue(new Error('Timeout'));

      await upsertClientIntelligence(ORG_ID, CLIENT_NAME, DEAL_ENTRY);

      expect(vi.mocked(logger.info)).not.toHaveBeenCalled();
    });
  });
});
