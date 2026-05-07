import { supabaseAdmin } from '@/lib/supabase';

interface AuditLogEntry {
  orgId: string | null;
  userId?: string | null;
  action: string;
  actorScope: 'user' | 'system' | 'stripe' | 'public';
  resourceType?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  request?: Request;
  sessionId?: string;
}

/**
 * Fire-and-forget audit log write for API routes.
 * Uses supabaseAdmin (service role) to bypass RLS.
 * Never throws — audit logging must not crash the main operation.
 */
export async function writeAuditLog(entry: AuditLogEntry): Promise<void> {
  try {
    await supabaseAdmin().from('audit_log').insert({
      org_id: entry.orgId,
      user_id: entry.userId ?? null,
      action: entry.action,
      actor_scope: entry.actorScope,
      resource_type: entry.resourceType ?? null,
      resource_id: entry.resourceId ?? null,
      metadata: entry.metadata ?? {},
      ip_address: entry.request?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
      user_agent: entry.request?.headers.get('user-agent') ?? null,
      session_id: entry.sessionId ?? null,
    });
  } catch (err) {
    // Audit logging should NEVER crash the main operation
    console.error('[audit-log] Failed to write:', err);
  }
}
