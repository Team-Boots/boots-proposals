import { getSupabase } from './db';
import { logger } from './logger';

export interface Job {
  id: string;
  org_id: string;
  created_by: string;
  job_type: 'generate_proposal' | 'parse_readme' | 'extract_text';
  status: string;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  created_at: string;
}

export async function claimNextJob(): Promise<string | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc('claim_next_job');
  if (error) {
    logger.error('Failed to claim job', { error: error.message });
    return null;
  }
  return data as string | null;
}

export async function getJob(jobId: string): Promise<Job> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .single();
  if (error || !data) {
    throw new Error(`Failed to fetch job ${jobId}: ${error?.message}`);
  }
  return data as Job;
}

export async function writeResult(jobId: string, result: Record<string, unknown>, tokens?: { input: number; output: number }) {
  const supabase = getSupabase();
  const update: Record<string, unknown> = {
    status: 'completed',
    result,
    completed_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  if (tokens) {
    update.actual_tokens = tokens.input + tokens.output;
  }
  const { error } = await supabase
    .from('jobs')
    .update(update)
    .eq('id', jobId);
  if (error) {
    throw new Error(`Failed to write result for job ${jobId}: ${error.message}`);
  }
}

export async function writeError(jobId: string, err: unknown) {
  const supabase = getSupabase();
  const errorMessage = err instanceof Error ? err.message : String(err);
  const { error } = await supabase
    .from('jobs')
    .update({
      status: 'failed',
      error: errorMessage,
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);
  if (error) {
    logger.error('Failed to write error for job', { job_id: jobId, write_error: error.message });
  }
}

export async function markCancelled(jobId: string) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('jobs')
    .update({
      status: 'cancelled',
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);
  if (error) {
    logger.error('Failed to mark job cancelled', { job_id: jobId, error: error.message });
  }
}
