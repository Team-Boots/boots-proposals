import { describe, test, expect } from 'vitest';
import { extractErrorCode } from '@/lib/integrations/error-codes';

/**
 * Tests for the sanitizer that gates what reaches
 * `connected_sources.status_message`. The invariant under test:
 *   extractErrorCode(anyString) returns either one of the known codes
 *   or the literal string "unknown" — never any substring of the input
 *   that isn't already in the allow list.
 */
describe('lib/integrations/error-codes :: extractErrorCode', () => {
  test.each([
    'invalid_grant',
    'invalid_client',
    'unauthorized_client',
    'access_denied',
    'invalid_scope',
    'timeout',
    'network_error',
  ])('pulls known code %s out of wrapping text', (code) => {
    const noisy = `Error fetching token: {"error":"${code}","error_description":"some leaky text"}`;
    expect(extractErrorCode(noisy)).toBe(code);
  });

  test('returns "unknown" when no known code is present', () => {
    expect(extractErrorCode('ECONNRESET: socket hangup')).toBe('unknown');
  });

  test('returns "unknown" on empty string', () => {
    expect(extractErrorCode('')).toBe('unknown');
  });

  test('output always matches a ^[a-z_]+$ shape (safe for status_message)', () => {
    const messy = [
      'Token exchange failed: invalid_grant',
      '500 Internal Server Error from https://secret.internal.host/oauth/token',
      'fetch failed',
      'pgcrypto: decrypt failed: invalid vault id 01234567-89ab-cdef-0123-456789abcdef',
      'ENOTFOUND oauth.fake-provider.example',
      '{"error":"access_denied","error_description":"The resource owner denied the request"}',
    ];
    for (const m of messy) {
      const out = extractErrorCode(m);
      expect(out).toMatch(/^[a-z_]+$/);
    }
  });

  test('raw upstream bodies, supabase messages, and vault errors never leak through', () => {
    // None of these contain a known code; all must become "unknown".
    const leaky = [
      'duplicate key value violates unique constraint "connected_sources_org_id_provider_key"',
      'permission denied for schema vault',
      'relation "ingestion_jobs" does not exist',
      'new row for relation "connected_sources" violates check constraint',
      '{"error_description":"Client secret abc123xyz leaked","error":"oops"}',
      'HTTP 502 Bad Gateway <html><body>nginx/1.25</body></html>',
    ];
    for (const m of leaky) {
      expect(extractErrorCode(m)).toBe('unknown');
    }
  });

  test('word-boundary: substring of a known code does not match', () => {
    // "invalid_grantx" is not a word-boundary hit on invalid_grant.
    expect(extractErrorCode('reason: invalid_grantx something')).toBe('unknown');
  });

  test('returns only the first match (stable, not concatenated)', () => {
    const out = extractErrorCode('error: invalid_grant; then: access_denied');
    expect(['invalid_grant', 'access_denied']).toContain(out);
    // And it's a single code, not a concatenation:
    expect(out).not.toContain(';');
  });
});

/**
 * Shape invariant used by `markSourceError` in the OAuth callback:
 *   final status_message = `${stage}:${extractErrorCode(err.message)}`
 * stage tokens are all lowercase snake_case developer constants, so the
 * composed string must match ^[a-z_]+:[a-z_]+$. This mirrors the shape
 * assertion called out in the security review.
 */
describe('lib/integrations/error-codes :: composed status_message shape', () => {
  const STAGES = [
    'exchange_failed',
    'vault_failed',
    'activate_failed',
    'job_failed',
    'enqueue_failed',
    'state_expired',
  ];

  const MESSY_INPUTS = [
    'Network error: ECONNRESET while fetching https://internal-host:8443/oauth/token',
    '{"error":"invalid_grant","error_description":"refresh token revoked for user leaked@example.com"}',
    'Vault RPC failed: pg_crypto: could not open /tmp/secret-0123',
    '',
    'duplicate key value violates unique constraint',
  ];

  test.each(STAGES)('stage=%s yields a safe composed message', (stage) => {
    for (const raw of MESSY_INPUTS) {
      const composed = `${stage}:${extractErrorCode(raw)}`;
      expect(composed).toMatch(/^[a-z_]+:[a-z_]+$/);
    }
  });
});
