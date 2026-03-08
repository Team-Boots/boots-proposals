/**
 * Unit Tests: worker/src/jobs.ts
 *
 * Tests writeResult() cost calculation, sanitizeErrorForUser() classification,
 * shouldRetry(), and requeueForRetry().
 * Mocks Supabase client via db module.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

// ── Mock Supabase ────────────────────────────────────────────────────
const mockUpdate = vi.fn();
const mockEq = vi.fn();

vi.mock('../../src/db', () => ({
  getSupabase: () => ({
    from: () => ({
      update: (data: Record<string, unknown>) => {
        mockUpdate(data);
        return {
          eq: (...args: unknown[]) => {
            mockEq(...args);
            return Promise.resolve({ error: null });
          },
        };
      },
    }),
  }),
}));

vi.mock('../../src/logger', () => ({
  logger: {
    error: vi.fn(),
    forJob: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
  },
}));

import { writeResult, sanitizeErrorForUser, shouldRetry, requeueForRetry } from '../../src/jobs';

// ── writeResult() ────────────────────────────────────────────────────
describe('writeResult()', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('with tokens calculates actual_cost_cents correctly (1000 input + 500 output)', async () => {
    await writeResult('job-1', { result: 'ok' }, { input: 1000, output: 500 });
    const updatePayload = mockUpdate.mock.calls[0][0];
    // Cost = ceil((1000 * 3 + 500 * 15) / 1_000_000 * 100)
    //      = ceil((3000 + 7500) / 1_000_000 * 100)
    //      = ceil(10500 / 1_000_000 * 100)
    //      = ceil(0.0105 * 100)
    //      = ceil(1.05)
    //      = 2
    expect(updatePayload.actual_cost_cents).toBe(2);
  });

  test('with tokens writes actual_tokens as sum of input + output', async () => {
    await writeResult('job-1', { result: 'ok' }, { input: 1000, output: 500 });
    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.actual_tokens).toBe(1500);
  });

  test('without tokens skips cost columns', async () => {
    await writeResult('job-1', { result: 'ok' });
    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.actual_tokens).toBeUndefined();
    expect(updatePayload.actual_cost_cents).toBeUndefined();
  });
});

// ── sanitizeErrorForUser() ───────────────────────────────────────────
describe('sanitizeErrorForUser()', () => {
  test('returns code billing for credit balance errors', () => {
    const result = sanitizeErrorForUser('Your credit balance is too low');
    expect(result.code).toBe('billing');
    expect(result.message).toBeTruthy();
  });

  test('returns code rate_limit for 429 errors', () => {
    const result = sanitizeErrorForUser('429 Too Many Requests');
    expect(result.code).toBe('rate_limit');
  });

  test('returns code auth for authentication errors', () => {
    const result = sanitizeErrorForUser('Invalid API key or unauthorized access');
    expect(result.code).toBe('auth');
  });

  test('returns code timeout for timeout errors', () => {
    const result = sanitizeErrorForUser('Request timed out after 60s');
    expect(result.code).toBe('timeout');
  });

  test('returns code ai_overloaded for 529 overloaded', () => {
    const result = sanitizeErrorForUser('529 Overloaded');
    expect(result.code).toBe('ai_overloaded');
  });

  test('returns code unknown for unrecognized errors', () => {
    const result = sanitizeErrorForUser('Something completely unexpected');
    expect(result.code).toBe('unknown');
  });
});

// ── shouldRetry() ────────────────────────────────────────────────────
describe('shouldRetry()', () => {
  test('returns true for retryable codes', () => {
    expect(shouldRetry('rate_limit')).toBe(true);
    expect(shouldRetry('timeout')).toBe(true);
    expect(shouldRetry('ai_overloaded')).toBe(true);
    expect(shouldRetry('network')).toBe(true);
  });

  test('returns false for non-retryable codes', () => {
    expect(shouldRetry('billing')).toBe(false);
    expect(shouldRetry('auth')).toBe(false);
    expect(shouldRetry('unknown')).toBe(false);
  });
});

// ── requeueForRetry() ────────────────────────────────────────────────
describe('requeueForRetry()', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('resets status to queued and clears started_at', async () => {
    await requeueForRetry('job-1', 0);
    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.status).toBe('queued');
    expect(updatePayload.started_at).toBeNull();
    expect(updatePayload.updated_at).toBeTruthy();
  });

  test('increments retry_count from currentRetryCount (HIGH-1 fix)', async () => {
    await requeueForRetry('job-1', 2);
    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.retry_count).toBe(3);
  });

  test('increments retry_count from 0 to 1 on first retry', async () => {
    await requeueForRetry('job-1', 0);
    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.retry_count).toBe(1);
  });

  test('passes correct job ID to eq filter', async () => {
    await requeueForRetry('job-abc', 1);
    expect(mockEq).toHaveBeenCalledWith('id', 'job-abc');
  });
});
