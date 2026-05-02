/**
 * Unit Tests: worker/src/handlers/intel-pipeline-helpers.ts
 *
 * Covers:
 * - withRunFailure: success path, Error throw, non-Error throw, and the
 *   .neq('status','failed') guard so a user-cancelled run keeps its
 *   "cancelled by user" error_text instead of being overwritten.
 * - setRunStatus: success path + the "already failed; aborting" throw that
 *   stops the worker pipeline mid-flight when a cancel has landed.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Each `from('client_intel_runs')` returns a chain. The terminal call's
// resolved value is set per-test via mockTerminal.
let mockTerminal: { error: unknown; data: Array<{ id: string }> | null } = {
  error: null,
  data: [{ id: 'run-1' }],
};
const captured: { update: Record<string, unknown> | null; chain: string[] } = {
  update: null,
  chain: [],
};

function makeChain() {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.update = vi.fn((payload: Record<string, unknown>) => {
    captured.update = payload;
    captured.chain.push('update');
    return chain;
  });
  chain.eq = vi.fn((col: string, val: unknown) => {
    captured.chain.push(`eq:${col}=${String(val)}`);
    return chain;
  });
  chain.neq = vi.fn((col: string, val: unknown) => {
    captured.chain.push(`neq:${col}=${String(val)}`);
    return chain;
  });
  // .select() can be terminal (returns {data,error}) for setRunStatus, or
  // the chain may end at .neq() for withRunFailure. We make both terminal-
  // compatible by giving every node a thenable shape via mockResolvedValue.
  chain.select = vi.fn(() => {
    captured.chain.push('select');
    return Promise.resolve(mockTerminal);
  });
  // Make the chain itself awaitable for the withRunFailure path that ends
  // at .neq() without .select() — Supabase query builders are PromiseLike.
  (chain as unknown as PromiseLike<unknown>).then = (
    onFulfilled: (value: unknown) => unknown,
  ) => Promise.resolve(mockTerminal).then(onFulfilled);
  return chain;
}

const mockFrom = vi.fn(() => makeChain());

vi.mock('../../../src/db', () => ({
  getSupabase: vi.fn(() => ({ from: mockFrom })),
}));

import {
  setRunStatus,
  withRunFailure,
} from '../../../src/handlers/intel-pipeline-helpers';

const RUN_ID = 'run-1234';

beforeEach(() => {
  mockFrom.mockClear();
  captured.update = null;
  captured.chain = [];
  mockTerminal = { error: null, data: [{ id: RUN_ID }] };
});

describe('withRunFailure', () => {
  it('returns the inner result on success without writing to client_intel_runs', async () => {
    const result = await withRunFailure(RUN_ID, async () => 'ok');
    expect(result).toBe('ok');
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('marks the run failed with error_text and re-throws when the inner fn throws an Error', async () => {
    const boom = new Error('extract parse failed at position 9129');
    await expect(
      withRunFailure(RUN_ID, async () => {
        throw boom;
      }),
    ).rejects.toBe(boom);

    expect(mockFrom).toHaveBeenCalledWith('client_intel_runs');
    expect(captured.update).toMatchObject({
      status: 'failed',
      error_text: 'extract parse failed at position 9129',
    });
    expect(typeof (captured.update as Record<string, unknown>).updated_at).toBe('string');
    // Must scope by id AND skip rows already failed (preserves cancel error_text).
    expect(captured.chain).toContain(`eq:id=${RUN_ID}`);
    expect(captured.chain).toContain('neq:status=failed');
  });

  it('stringifies non-Error throws into error_text', async () => {
    await expect(
      withRunFailure(RUN_ID, async () => {
        throw 'raw string failure';
      }),
    ).rejects.toBe('raw string failure');

    expect(captured.update).toMatchObject({
      status: 'failed',
      error_text: 'raw string failure',
    });
  });
});

describe('setRunStatus', () => {
  it('updates status when the run is not already failed', async () => {
    mockTerminal = { error: null, data: [{ id: RUN_ID }] };
    await expect(setRunStatus(RUN_ID, 'extracting')).resolves.toBeUndefined();
    expect(captured.update).toMatchObject({ status: 'extracting' });
    expect(captured.chain).toContain('neq:status=failed');
    expect(captured.chain).toContain('select');
  });

  it('throws "already failed; aborting" when no rows match (run was cancelled)', async () => {
    mockTerminal = { error: null, data: [] };
    await expect(setRunStatus(RUN_ID, 'scoring')).rejects.toThrow(/already failed; aborting/);
  });

  it('throws when the DB returns an error', async () => {
    mockTerminal = { error: { message: 'boom' }, data: null };
    await expect(setRunStatus(RUN_ID, 'scoring')).rejects.toThrow(/Failed to set run/);
  });
});
