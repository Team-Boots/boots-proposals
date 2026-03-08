/**
 * HIGH-4: safeError() — Error Sanitization
 *
 * Verifies that safeError() never leaks raw error messages to clients.
 * Always returns the fallback message, and logs the real error via console.error.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { safeError } from '@/lib/api-error';

describe('safeError()', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  test('returns fallback message, not the raw error message', () => {
    const result = safeError({ message: 'relation "jobs" does not exist' });
    expect(result).toBe('An unexpected error occurred');
    expect(result).not.toContain('relation');
    expect(result).not.toContain('jobs');
  });

  test('returns custom fallback when provided', () => {
    const result = safeError({ message: 'db error' }, 'Something went wrong');
    expect(result).toBe('Something went wrong');
  });

  test('logs the real error via console.error', () => {
    safeError({ message: 'SENSITIVE: password hash leaked' });
    expect(console.error).toHaveBeenCalledWith(
      '[API Error]',
      'SENSITIVE: password hash leaked',
    );
  });

  test('handles string errors', () => {
    const result = safeError('raw string error');
    expect(result).toBe('An unexpected error occurred');
    expect(console.error).toHaveBeenCalledWith('[API Error]', 'raw string error');
  });

  test('handles Error objects', () => {
    const result = safeError(new Error('TypeError: cannot read property'));
    expect(result).toBe('An unexpected error occurred');
    expect(console.error).toHaveBeenCalledWith(
      '[API Error]',
      'TypeError: cannot read property',
    );
  });

  test('handles unknown types (null, number, undefined)', () => {
    const result1 = safeError(null);
    expect(result1).toBe('An unexpected error occurred');

    const result2 = safeError(42);
    expect(result2).toBe('An unexpected error occurred');

    const result3 = safeError(undefined);
    expect(result3).toBe('An unexpected error occurred');
  });

  test('never returns the raw error content regardless of input', () => {
    const sensitiveErrors = [
      { message: 'duplicate key value violates unique constraint "users_email_key"' },
      'FATAL: password authentication failed for user "supabase_admin"',
      new Error('connect ECONNREFUSED 10.0.0.1:5432'),
      { message: 'JWT expired' },
    ];

    for (const err of sensitiveErrors) {
      const result = safeError(err);
      expect(result).toBe('An unexpected error occurred');
    }
  });
});
