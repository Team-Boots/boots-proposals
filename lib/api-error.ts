/**
 * Sanitize Supabase/internal errors before returning to clients.
 * Logs the real error server-side for debugging, returns a generic message.
 */

export function safeError(
  error: { message?: string } | string | unknown,
  fallback = 'An unexpected error occurred',
): string {
  const raw = typeof error === 'string'
    ? error
    : (error as { message?: string })?.message || String(error);

  // Log the real error server-side (visible in Vercel logs / Sentry)
  console.error('[API Error]', raw);

  return fallback;
}
