/**
 * Tests for worker/src/audit-log.ts — Worker-side audit log helper
 *
 * Verifies:
 * - Correct INSERT payload with actor_scope='worker'
 * - Fire-and-forget: never throws even when Supabase fails
 * - Nullable fields handled correctly
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockInsert = vi.fn();

vi.mock('../../../worker/src/db', () => ({
  getSupabase: vi.fn(() => ({
    from: vi.fn(() => ({
      insert: mockInsert,
    })),
  })),
}));

vi.mock('../../../worker/src/logger', () => ({
  logger: {
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

// Import after mocks
const { writeWorkerAuditLog } = await import('../../../worker/src/audit-log');

describe('writeWorkerAuditLog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockResolvedValue({ error: null });
  });

  it('inserts with actor_scope=worker and all fields', async () => {
    await writeWorkerAuditLog({
      orgId: 'org-1',
      userId: 'user-1',
      action: 'generate_proposal.completed',
      resourceType: 'job',
      resourceId: 'job-1',
      metadata: { tokens_input: 100, tokens_output: 200, duration_ms: 5000 },
    });

    expect(mockInsert).toHaveBeenCalledOnce();
    expect(mockInsert).toHaveBeenCalledWith({
      org_id: 'org-1',
      user_id: 'user-1',
      action: 'generate_proposal.completed',
      actor_scope: 'worker',
      resource_type: 'job',
      resource_id: 'job-1',
      metadata: { tokens_input: 100, tokens_output: 200, duration_ms: 5000 },
      ip_address: null,
      user_agent: null,
      session_id: null,
    });
  });

  it('always sets actor_scope to worker', async () => {
    await writeWorkerAuditLog({
      orgId: 'org-1',
      action: 'job.cancelled_by_kill_switch',
    });

    const payload = mockInsert.mock.calls[0][0];
    expect(payload.actor_scope).toBe('worker');
  });

  it('defaults optional fields to null', async () => {
    await writeWorkerAuditLog({
      orgId: 'org-1',
      action: 'minimal.event',
    });

    const payload = mockInsert.mock.calls[0][0];
    expect(payload.user_id).toBeNull();
    expect(payload.resource_type).toBeNull();
    expect(payload.resource_id).toBeNull();
    expect(payload.metadata).toEqual({});
  });

  it('never throws when Supabase insert fails', async () => {
    mockInsert.mockRejectedValue(new Error('Connection timeout'));

    await expect(
      writeWorkerAuditLog({
        orgId: 'org-1',
        action: 'test.action',
      }),
    ).resolves.toBeUndefined();
  });

  it('logs error when insert fails', async () => {
    const { logger } = await import('../../../worker/src/logger');
    mockInsert.mockRejectedValue(new Error('DB error'));

    await writeWorkerAuditLog({
      orgId: 'org-1',
      action: 'test.action',
    });

    expect(logger.error).toHaveBeenCalledWith(
      'Failed to write audit log',
      expect.objectContaining({ action: 'test.action' }),
    );
  });
});
