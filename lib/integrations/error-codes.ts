/**
 * Known, stable OAuth/provider error codes that are safe to surface in
 * `connected_sources.status_message`. Any error message that does not match
 * one of these codes is mapped to `unknown` so we never leak raw upstream
 * response bodies, Supabase error text, vault errors, or internal hostnames
 * into the admin UI.
 *
 * Mirrors `worker/src/integrations/token-refresh.ts` extractErrorCode() but
 * with a broader vocabulary because the OAuth callback handles more failure
 * modes than refresh (network timeouts, scope errors).
 *
 * The callback and the worker run in different TypeScript project roots, so
 * the helper is duplicated by design (same pattern as `PROVIDER_TOKEN_URLS`
 * in the worker which mirrors `lib/integrations/providers.ts`).
 */
const KNOWN_CODES = [
  'invalid_grant',
  'invalid_client',
  'unauthorized_client',
  'access_denied',
  'invalid_scope',
  'timeout',
  'network_error',
] as const;

export function extractErrorCode(message: string): string {
  const match = message.match(new RegExp(`\\b(${KNOWN_CODES.join('|')})\\b`));
  return match?.[1] ?? 'unknown';
}
