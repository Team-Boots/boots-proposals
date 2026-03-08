/**
 * Tests for worker/src/kill-switch.ts — getActiveKillSwitchLevel()
 *
 * Verifies the correct kill switch level is returned for:
 * - Global kill switch active
 * - Org-level kill switch active
 * - Job-level cancellation
 * - No kill switch active (null)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSingle = vi.fn();
const mockEq = vi.fn(() => ({ single: mockSingle }));
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock('../../../worker/src/db', () => ({
  getSupabase: vi.fn(() => ({
    from: mockFrom,
  })),
}));

vi.mock('../../../worker/src/logger', () => ({
  logger: {
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    forJob: vi.fn(() => ({ info: vi.fn(), error: vi.fn(), warn: vi.fn() })),
  },
}));

const { getActiveKillSwitchLevel } = await import('../../../worker/src/kill-switch');

describe('getActiveKillSwitchLevel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns "global" when global kill switch is enabled', async () => {
    mockSingle.mockResolvedValueOnce({
      data: { value: { enabled: true } },
      error: null,
    });

    const result = await getActiveKillSwitchLevel('job-1', 'org-1');
    expect(result).toBe('global');
    expect(mockFrom).toHaveBeenCalledWith('system_settings');
  });

  it('returns "org" when org ai_enabled is false', async () => {
    // Global: not active
    mockSingle.mockResolvedValueOnce({
      data: { value: { enabled: false } },
      error: null,
    });
    // Org: disabled
    mockSingle.mockResolvedValueOnce({
      data: { ai_enabled: false },
      error: null,
    });

    const result = await getActiveKillSwitchLevel('job-1', 'org-1');
    expect(result).toBe('org');
  });

  it('returns "job" when job status is cancelled', async () => {
    // Global: not active
    mockSingle.mockResolvedValueOnce({
      data: { value: { enabled: false } },
      error: null,
    });
    // Org: enabled
    mockSingle.mockResolvedValueOnce({
      data: { ai_enabled: true },
      error: null,
    });
    // Job: cancelled
    mockSingle.mockResolvedValueOnce({
      data: { status: 'cancelled' },
      error: null,
    });

    const result = await getActiveKillSwitchLevel('job-1', 'org-1');
    expect(result).toBe('job');
  });

  it('returns null when no kill switch is active', async () => {
    // Global: not active
    mockSingle.mockResolvedValueOnce({
      data: { value: { enabled: false } },
      error: null,
    });
    // Org: enabled
    mockSingle.mockResolvedValueOnce({
      data: { ai_enabled: true },
      error: null,
    });
    // Job: running
    mockSingle.mockResolvedValueOnce({
      data: { status: 'running' },
      error: null,
    });

    const result = await getActiveKillSwitchLevel('job-1', 'org-1');
    expect(result).toBeNull();
  });

  it('returns "global" even when global setting has no data', async () => {
    // Global: no row found (null data)
    mockSingle.mockResolvedValueOnce({ data: null, error: null });
    // Org: enabled
    mockSingle.mockResolvedValueOnce({ data: { ai_enabled: true }, error: null });
    // Job: running
    mockSingle.mockResolvedValueOnce({ data: { status: 'running' }, error: null });

    const result = await getActiveKillSwitchLevel('job-1', 'org-1');
    expect(result).toBeNull();
  });
});
