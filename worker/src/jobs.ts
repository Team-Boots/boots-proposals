import { getSupabase } from './db';
import { logger } from './logger';

export interface Job {
  id: string;
  org_id: string;
  created_by: string;
  job_type: 'generate_proposal' | 'parse_readme' | 'extract_text' | 'generate_contract';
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

/**
 * Sanitize error messages before storing in the jobs table.
 * Raw API errors (Anthropic, Stripe, etc.) should never reach users.
 * The original error is already captured by Sentry for debugging.
 */
function sanitizeErrorForUser(raw: string): string {
  const lower = raw.toLowerCase();

  // Catch raw API JSON responses that leaked through (e.g. '400 {"type":"error",...}')
  if (lower.includes('"type":"error"') || lower.includes('"type": "error"'))
    return 'AI service temporarily unavailable. Please try again later.';

  // Catch HTTP status code prefixed errors (e.g. '400 Bad Request', '529 Overloaded')
  if (/^\d{3}\s/.test(raw))
    return 'Generation failed. Please try again.';

  if (lower.includes('credit balance') || lower.includes('billing') || lower.includes('insufficient'))
    return 'AI service temporarily unavailable. Please try again later.';
  if (lower.includes('rate_limit') || lower.includes('rate limit') || lower.includes('too many requests'))
    return 'Service is busy. Please try again in a few minutes.';
  if (lower.includes('overloaded') || lower.includes('capacity'))
    return 'AI service is under heavy load. Please try again shortly.';
  if (lower.includes('authentication') || lower.includes('api_key') || lower.includes('unauthorized'))
    return 'AI service configuration error. Please contact support.';
  if (lower.includes('timeout') || lower.includes('timed out'))
    return 'Request timed out. Please try again.';
  if (lower.includes('connection') || lower.includes('econnrefused') || lower.includes('enotfound'))
    return 'Could not reach AI service. Please try again.';
  return 'Generation failed. Please try again.';
}

export async function writeError(jobId: string, err: unknown) {
  const supabase = getSupabase();
  const rawMessage = err instanceof Error ? err.message : String(err);
  const userMessage = sanitizeErrorForUser(rawMessage);
  logger.error('Job error (raw)', { job_id: jobId, raw_error: rawMessage });
  const { error } = await supabase
    .from('jobs')
    .update({
      status: 'failed',
      error: userMessage,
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
