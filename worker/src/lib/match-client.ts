import { getSupabase } from '../db';
import { logger } from '../logger';

export interface MatchClientResult {
  clientId: string;
  created: boolean;
}

// Case-insensitive normalized match on clients(org_id, name). Returns the
// existing client_id when one matches; otherwise inserts a new clients row
// flagged prospect=true and returns that id. Returns null when the input
// name is empty after trimming so the caller can skip dispatch entirely.
//
// Race window: clients has no UNIQUE constraint on (org_id, name), so two
// concurrent uploads naming the same brand-new client in the same org can
// each create a prospect row. Acceptable for v1 — manual cleanup is one
// delete and the case is rare. If volume becomes painful, upgrade to
// pg_trgm fuzzy similarity or add a partial UNIQUE index in a follow-up.
export async function matchOrCreateClient(input: {
  orgId: string;
  name: string;
}): Promise<MatchClientResult | null> {
  const normalized = input.name.trim();
  if (normalized.length === 0) {
    logger.warn('matchOrCreateClient skipped: empty name', { org_id: input.orgId });
    return null;
  }

  const supabase = getSupabase();

  // ilike is case-insensitive but treats % and _ as wildcards. Escape both
  // so a name like "10% Off Roofing" doesn't match unintended rows.
  const ilikePattern = normalized.replace(/[\\%_]/g, (c) => `\\${c}`);

  const { data: existing, error: selectErr } = await supabase
    .from('clients')
    .select('id')
    .eq('org_id', input.orgId)
    .ilike('name', ilikePattern)
    .limit(1)
    .maybeSingle();

  if (selectErr) {
    throw new Error(`matchOrCreateClient: clients SELECT failed: ${selectErr.message}`);
  }
  if (existing?.id) {
    return { clientId: existing.id as string, created: false };
  }

  const { data: inserted, error: insertErr } = await supabase
    .from('clients')
    .insert({
      org_id: input.orgId,
      name: normalized,
      prospect: true,
    })
    .select('id')
    .single();

  if (insertErr || !inserted) {
    throw new Error(
      `matchOrCreateClient: clients INSERT failed: ${insertErr?.message ?? 'no data'}`,
    );
  }

  return { clientId: inserted.id as string, created: true };
}
