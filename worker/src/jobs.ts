import { getSupabase } from './db';
import { logger } from './logger';
import type { ErrorCode } from './types';

export interface Job {
  id: string;
  org_id: string;
  created_by: string;
  job_type:
    | 'generate_proposal'
    | 'parse_readme'
    | 'extract_text'
    | 'generate_contract'
    | 'collect_sources'
    | 'extract_intel'
    | 'apply_industry_pack'
    | 'score_intel'
    | 'await_human_review'
    | 'write_memory'
    | 'extract_deal_brief'
    | 'render_signed_pdf';
  status: string;
  payload: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  error_code: string | null;
  retry_count: number;
  max_retries: number;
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
    // Claude Sonnet 4.5: $3/1M input, $15/1M output
    update.actual_cost_cents = Math.ceil(
      (tokens.input * 3 + tokens.output * 15) / 1_000_000 * 100
    );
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
 * Returns both a customer-facing message and an admin-visible error code.
 * Raw API errors (Anthropic, Stripe, etc.) should never reach users.
 * The original error is already captured by Sentry for debugging.
 */
export function sanitizeErrorForUser(raw: string): { message: string; code: ErrorCode } {
  const lower = raw.toLowerCase();

  // Billing / credit errors
  if (lower.includes('credit balance') || lower.includes('billing') || lower.includes('insufficient'))
    return { message: 'Generation temporarily unavailable. Please try again later or contact support.', code: 'billing' };

  // Rate limit (check before generic HTTP status codes)
  if (lower.includes('rate_limit') || lower.includes('rate limit') || lower.includes('too many requests') || /^429\s/.test(raw))
    return { message: 'AI service is busy. Please try again in a moment.', code: 'rate_limit' };

  // Overloaded
  if (lower.includes('overloaded') || lower.includes('capacity') || /^529\s/.test(raw))
    return { message: 'AI service is under heavy load. Please try again shortly.', code: 'ai_overloaded' };

  // Auth
  if (lower.includes('authentication') || lower.includes('api_key') || lower.includes('unauthorized'))
    return { message: 'Generation service configuration error. Please contact support.', code: 'auth' };

  // Timeout
  if (lower.includes('timeout') || lower.includes('timed out'))
    return { message: 'Generation took too long. Please try again.', code: 'timeout' };

  // Network
  if (lower.includes('connection') || lower.includes('econnrefused') || lower.includes('enotfound'))
    return { message: 'Could not reach AI service. Please try again.', code: 'network' };

  // File parse — Upload Docs handler throws "Could not parse..." when every
  // file fails. Surface a clearer message instead of the generic default so
  // users know to try a different file format.
  if (lower.includes('could not parse') || lower.includes('no text content extracted'))
    return {
      message: "Couldn't read one of your files. Try a different format (PDF, TXT, MD) or check the file isn't corrupt.",
      code: 'parse_failure',
    };

  // Raw API JSON responses
  if (lower.includes('"type":"error"') || lower.includes('"type": "error"'))
    return { message: 'AI service temporarily unavailable. Please try again later.', code: 'unknown' };

  // HTTP status code prefixed errors
  if (/^\d{3}\s/.test(raw))
    return { message: 'Generation failed. Please try again.', code: 'unknown' };

  return { message: 'Generation failed. Please try again.', code: 'unknown' };
}

export async function writeError(jobId: string, err: unknown) {
  const supabase = getSupabase();
  const rawMessage = err instanceof Error ? err.message : String(err);
  const rawStack = err instanceof Error ? err.stack : undefined;
  const { message: userMessage, code: errorCode } = sanitizeErrorForUser(rawMessage);
  logger.error('Job error (raw)', {
    job_id: jobId,
    raw_error: rawMessage,
    raw_stack: rawStack,
    error_code: errorCode,
  });
  const { error } = await supabase
    .from('jobs')
    .update({
      status: 'failed',
      error: userMessage,
      error_code: errorCode,
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);
  if (error) {
    logger.error('Failed to write error for job', { job_id: jobId, write_error: error.message });
  }
}

// ── Retry Logic ──────────────────────────────────────────────────────

const RETRYABLE_CODES: ErrorCode[] = ['rate_limit', 'timeout', 'ai_overloaded', 'network'];

export function shouldRetry(code: ErrorCode): boolean {
  return RETRYABLE_CODES.includes(code);
}

export async function requeueForRetry(jobId: string, currentRetryCount: number) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('jobs')
    .update({
      status: 'queued',
      started_at: null,
      retry_count: currentRetryCount + 1,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);
  if (error) {
    logger.error('Failed to requeue job for retry', { job_id: jobId, error: error.message });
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
