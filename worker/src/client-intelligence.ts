import { getSupabase } from './db';
import { logger } from './logger';

interface DealEntry {
  proposal_id: string;
  project_name: string;
  created_at: string;
  outcome: string;
}

/**
 * Upsert a client_intelligence row after proposal generation.
 * - New client: creates row with initial deal_history entry
 * - Existing client: appends to deal_history array
 * Fire-and-forget — never throws, never crashes the worker.
 */
export async function upsertClientIntelligence(
  orgId: string,
  clientName: string,
  dealEntry: DealEntry,
): Promise<void> {
  if (!clientName) return; // No client name = nothing to track

  try {
    const supabase = getSupabase();

    // Check if row exists for this org + client
    const { data: existing } = await supabase
      .from('client_intelligence')
      .select('id, deal_history')
      .eq('org_id', orgId)
      .eq('client_name', clientName)
      .limit(1)
      .single();

    if (existing) {
      // Append to deal_history
      const history = (existing.deal_history as DealEntry[]) || [];
      history.push(dealEntry);
      await supabase
        .from('client_intelligence')
        .update({ deal_history: history, updated_at: new Date().toISOString() })
        .eq('id', existing.id);
      logger.info('Updated client_intelligence', { org_id: orgId, client_name: clientName });
    } else {
      // Create new row
      await supabase
        .from('client_intelligence')
        .insert({
          org_id: orgId,
          client_name: clientName,
          psychographics: {},
          deal_history: [dealEntry],
        });
      logger.info('Created client_intelligence', { org_id: orgId, client_name: clientName });
    }
  } catch (err) {
    logger.error('Failed to upsert client_intelligence', {
      error: err,
      org_id: orgId,
      client_name: clientName,
    });
  }
}
