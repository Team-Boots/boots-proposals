/**
 * Unit Tests: worker/src/handlers/intel-pipeline-helpers.ts → withRunFailure
 *
 * Verifies:
 * - On success, returns the inner function's result and never touches the DB
 * - On error, updates client_intel_runs with status='failed' and error_text=message
 *   for the matching runId, then re-throws the original error
 * - Stringifies non-Error throws (e.g. string, object) into error_text
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));

vi.mock('../../../src/db', () => ({
  getSupabase: vi.fn(() => ({ from: mockFrom })),
}));

import { withRunFailure } from '../../../src/handlers/intel-pipeline-helpers';

const RUN_ID = 'run-1234';

beforeEach(() => {
  mockEq.mockReset();
  mockUpdate.mockReset();
  mockFrom.mockReset();
  mockEq.mockResolvedValue({ error: null });
  mockUpdate.mockImplementation(() => ({ eq: mockEq }));
  mockFrom.mockImplementation(() => ({ update: mockUpdate }));
});

describe('withRunFailure', () => {
  it('returns the inner result on success without writing to client_intel_runs', async () => {
    const result = await withRunFailure(RUN_ID, async () => 'ok');
    expect(result).toBe('ok');
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('marks the run failed with error_text and re-throws when the inner fn throws an Error', async () => {
    const boom = new Error('extract parse failed at position 9129');
    await expect(
      withRunFailure(RUN_ID, async () => {
        throw boom;
      }),
    ).rejects.toBe(boom);

    expect(mockFrom).toHaveBeenCalledWith('client_intel_runs');
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const updatePayload = mockUpdate.mock.calls[0][0] as Record<string, unknown>;
    expect(updatePayload.status).toBe('failed');
    expect(updatePayload.error_text).toBe('extract parse failed at position 9129');
    expect(typeof updatePayload.updated_at).toBe('string');
    expect(mockEq).toHaveBeenCalledWith('id', RUN_ID);
  });

  it('stringifies non-Error throws into error_text', async () => {
    await expect(
      withRunFailure(RUN_ID, async () => {
        throw 'raw string failure';
      }),
    ).rejects.toBe('raw string failure');

    const updatePayload = mockUpdate.mock.calls[0][0] as Record<string, unknown>;
    expect(updatePayload.error_text).toBe('raw string failure');
  });
});
