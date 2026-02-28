/**
 * Tests for lib/audit-log.ts — API-side audit log helper
 *
 * Verifies:
 * - Correct INSERT payload to audit_log table
 * - Fire-and-forget: never throws even when Supabase fails
 * - IP extraction from x-forwarded-for
 * - User-agent extraction
 * - Nullable fields handled correctly
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockInsert = vi.fn();

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: vi.fn(() => ({
    from: vi.fn(() => ({
      insert: mockInsert,
    })),
  })),
}));

import { writeAuditLog } from '@/lib/audit-log';

describe('writeAuditLog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockResolvedValue({ error: null });
  });

  it('inserts correct payload with all fields', async () => {
    const req = new Request('http://localhost/api/test', {
      headers: {
        'x-forwarded-for': '1.2.3.4, 5.6.7.8',
        'user-agent': 'Mozilla/5.0 Test',
      },
    });

    await writeAuditLog({
      orgId: 'org-1',
      userId: 'user-1',
      action: 'test.action',
      actorScope: 'user',
      resourceType: 'job',
      resourceId: 'job-1',
      metadata: { key: 'value' },
      request: req,
      sessionId: 'sess-1',
    });

    expect(mockInsert).toHaveBeenCalledOnce();
    expect(mockInsert).toHaveBeenCalledWith({
      org_id: 'org-1',
      user_id: 'user-1',
      action: 'test.action',
      actor_scope: 'user',
      resource_type: 'job',
      resource_id: 'job-1',
      metadata: { key: 'value' },
      ip_address: '1.2.3.4',
      user_agent: 'Mozilla/5.0 Test',
      session_id: 'sess-1',
    });
  });

  it('handles null org_id for system events', async () => {
    await writeAuditLog({
      orgId: null,
      action: 'auth.login.failed',
      actorScope: 'system',
      metadata: { email: 'bad@test.com' },
    });

    expect(mockInsert).toHaveBeenCalledOnce();
    const payload = mockInsert.mock.calls[0][0];
    expect(payload.org_id).toBeNull();
    expect(payload.user_id).toBeNull();
    expect(payload.ip_address).toBeNull();
    expect(payload.user_agent).toBeNull();
    expect(payload.session_id).toBeNull();
  });

  it('defaults optional fields to null', async () => {
    await writeAuditLog({
      orgId: 'org-1',
      action: 'minimal.event',
      actorScope: 'user',
    });

    const payload = mockInsert.mock.calls[0][0];
    expect(payload.resource_type).toBeNull();
    expect(payload.resource_id).toBeNull();
    expect(payload.metadata).toEqual({});
  });

  it('never throws when Supabase insert fails', async () => {
    mockInsert.mockRejectedValue(new Error('DB connection refused'));

    // Should not throw
    await expect(
      writeAuditLog({
        orgId: 'org-1',
        action: 'test.action',
        actorScope: 'user',
      }),
    ).resolves.toBeUndefined();
  });

  it('extracts first IP from x-forwarded-for chain', async () => {
    const req = new Request('http://localhost/api/test', {
      headers: { 'x-forwarded-for': '10.0.0.1, 192.168.1.1, 172.16.0.1' },
    });

    await writeAuditLog({
      orgId: 'org-1',
      action: 'test.ip',
      actorScope: 'user',
      request: req,
    });

    const payload = mockInsert.mock.calls[0][0];
    expect(payload.ip_address).toBe('10.0.0.1');
  });

  it('supports stripe actor scope', async () => {
    await writeAuditLog({
      orgId: 'org-1',
      action: 'stripe.webhook.received',
      actorScope: 'stripe',
    });

    const payload = mockInsert.mock.calls[0][0];
    expect(payload.actor_scope).toBe('stripe');
  });
});
