import { getSupabase } from './db';
import { logger } from './logger';

export async function isKillSwitchActive(jobId: string, orgId: string): Promise<boolean> {
  const supabase = getSupabase();

  // 1. Global kill switch
  const { data: setting } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'ai_kill_switch')
    .single();

  if (setting?.value && (setting.value as { enabled?: boolean }).enabled === true) {
    logger.warn('Global AI kill switch is active', { job_id: jobId });
    return true;
  }

  // 2. Org-level kill switch
  const { data: org } = await supabase
    .from('organizations')
    .select('ai_enabled')
    .eq('id', orgId)
    .single();

  if (org && org.ai_enabled === false) {
    logger.warn('Org AI is disabled', { job_id: jobId, org_id: orgId });
    return true;
  }

  // 3. Job-level cancellation
  const { data: job } = await supabase
    .from('jobs')
    .select('status')
    .eq('id', jobId)
    .single();

  if (job?.status === 'cancelled') {
    logger.info('Job was cancelled', { job_id: jobId });
    return true;
  }

  return false;
}

/**
 * Returns which kill switch level is active, or null if none.
 * Used by audit logging to record WHY a job was blocked.
 */
export async function getActiveKillSwitchLevel(
  jobId: string,
  orgId: string
): Promise<'global' | 'org' | 'job' | null> {
  const supabase = getSupabase();

  // 1. Global kill switch
  const { data: setting } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'ai_kill_switch')
    .single();

  if (setting?.value && (setting.value as { enabled?: boolean }).enabled === true) {
    return 'global';
  }

  // 2. Org-level kill switch
  const { data: org } = await supabase
    .from('organizations')
    .select('ai_enabled')
    .eq('id', orgId)
    .single();

  if (org && org.ai_enabled === false) {
    return 'org';
  }

  // 3. Job-level cancellation
  const { data: job } = await supabase
    .from('jobs')
    .select('status')
    .eq('id', jobId)
    .single();

  if (job?.status === 'cancelled') {
    return 'job';
  }

  return null;
}

export async function isJobCancelled(jobId: string): Promise<boolean> {
  const supabase = getSupabase();
  const { data } = await supabase
    .from('jobs')
    .select('status')
    .eq('id', jobId)
    .single();
  return data?.status === 'cancelled';
}
