import { getSupabase } from './db';
import { logger } from './logger';

interface WorkerAuditEntry {
  orgId: string;
  userId?: string | null;
  action: string;
  resourceType?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Fire-and-forget audit log write for the worker.
 * Uses the service-role Supabase client from ./db.
 * Never throws — audit logging must not crash the worker poll loop.
 */
export async function writeWorkerAuditLog(entry: WorkerAuditEntry): Promise<void> {
  try {
    const supabase = getSupabase();
    await supabase.from('audit_log').insert({
      org_id: entry.orgId,
      user_id: entry.userId ?? null,
      action: entry.action,
      actor_scope: 'worker',
      resource_type: entry.resourceType ?? null,
      resource_id: entry.resourceId ?? null,
      metadata: entry.metadata ?? {},
      ip_address: null,
      user_agent: null,
      session_id: null,
    });
  } catch (err) {
    // Never let audit logging crash the worker
    logger.error('Failed to write audit log', { error: err, action: entry.action });
  }
}
