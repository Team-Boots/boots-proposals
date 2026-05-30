/**
 * Unit Tests: worker/src/lib/match-client.ts
 *
 * Verifies case-insensitive normalized match on clients(org_id, name) and
 * the prospect=true insert path when no existing client matches. Empty
 * names return null so the caller can skip dispatch entirely.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';

const mockMaybeSingle = vi.fn();
const mockInsertSingle = vi.fn();
const mockInsertCall = vi.fn();
const mockIlikeCall = vi.fn();
const mockEqCall = vi.fn();

vi.mock('../../src/db', () => ({
  getSupabase: () => ({
    from: () => ({
      // SELECT chain: .select('id').eq(...).ilike(...).limit(1).maybeSingle()
      select: () => ({
        eq: (col: string, val: string) => {
          mockEqCall(col, val);
          return {
            ilike: (col2: string, pattern: string) => {
              mockIlikeCall(col2, pattern);
              return {
                limit: () => ({
                  maybeSingle: () => mockMaybeSingle(),
                }),
              };
            },
          };
        },
      }),
      // INSERT chain: .insert(payload).select('id').single()
      insert: (payload: Record<string, unknown>) => {
        mockInsertCall(payload);
        return {
          select: () => ({
            single: () => mockInsertSingle(),
          }),
        };
      },
    }),
  }),
}));

vi.mock('../../src/logger', () => ({
  logger: {
    warn: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
    forJob: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
  },
}));

import { matchOrCreateClient } from '../../src/lib/match-client';

describe('matchOrCreateClient()', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns null when name is empty after trim', async () => {
    const result = await matchOrCreateClient({ orgId: 'org-1', name: '   ' });
    expect(result).toBeNull();
    expect(mockMaybeSingle).not.toHaveBeenCalled();
    expect(mockInsertCall).not.toHaveBeenCalled();
  });

  test('existing client match returns clientId with created=false', async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: { id: 'client-existing' }, error: null });
    const result = await matchOrCreateClient({ orgId: 'org-1', name: 'Acme Co' });
    expect(result).toEqual({ clientId: 'client-existing', created: false });
    expect(mockInsertCall).not.toHaveBeenCalled();
  });

  test('no match inserts a new prospect=true row and returns created=true', async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mockInsertSingle.mockResolvedValueOnce({ data: { id: 'client-new' }, error: null });
    const result = await matchOrCreateClient({ orgId: 'org-1', name: '  Bob Roofing  ' });
    expect(result).toEqual({ clientId: 'client-new', created: true });
    expect(mockInsertCall).toHaveBeenCalledWith({
      org_id: 'org-1',
      name: 'Bob Roofing',
      prospect: true,
    });
  });

  test('escapes ilike wildcards in the search pattern', async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mockInsertSingle.mockResolvedValueOnce({ data: { id: 'client-x' }, error: null });
    await matchOrCreateClient({ orgId: 'org-1', name: '10% Off Roofing_Co' });
    expect(mockIlikeCall).toHaveBeenCalledWith('name', '10\\% Off Roofing\\_Co');
  });

  test('SELECT error throws', async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'rls denied' } });
    await expect(
      matchOrCreateClient({ orgId: 'org-1', name: 'Acme' }),
    ).rejects.toThrow(/SELECT failed: rls denied/);
  });

  test('INSERT error throws', async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    mockInsertSingle.mockResolvedValueOnce({ data: null, error: { message: 'check violation' } });
    await expect(
      matchOrCreateClient({ orgId: 'org-1', name: 'Acme' }),
    ).rejects.toThrow(/INSERT failed: check violation/);
  });
});
