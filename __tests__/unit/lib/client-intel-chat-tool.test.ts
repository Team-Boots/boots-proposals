import { describe, test, expect, vi, beforeEach } from 'vitest';
import { executeCreateClientAndResearch } from '@/lib/client-intel/chat-tool';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';

interface ClientRow {
  id: string;
  name: string;
}

interface FakeState {
  existingClients: ClientRow[];
  insertedClient?: ClientRow;
  insertRunSucceeds: boolean;
  insertJobSucceeds: boolean;
  insertedRunId?: string;
}

function makeFakeSupabase(state: FakeState) {
  return {
    from(table: string) {
      if (table === 'clients') {
        return {
          select() {
            return {
              eq() {
                return {
                  ilike(_col: string, value: string) {
                    return {
                      limit() {
                        return {
                          maybeSingle: async () => {
                            const match = state.existingClients.find(
                              (c) => c.name.toLowerCase() === value.toLowerCase(),
                            );
                            return { data: match ?? null, error: null };
                          },
                        };
                      },
                    };
                  },
                };
              },
              // For dispatch helper's "verify the client belongs to this org" lookup
              eq2() {},
            };
          },
          insert(row: { name: string }) {
            const inserted: ClientRow = { id: 'client-new-1', name: row.name };
            state.insertedClient = inserted;
            return {
              select: () => ({
                single: async () => ({ data: inserted, error: null }),
              }),
            };
          },
        };
      }

      if (table === 'client_intel_runs') {
        return {
          insert() {
            if (!state.insertRunSucceeds) {
              return {
                select: () => ({
                  single: async () => ({ data: null, error: { message: 'fail' } }),
                }),
              };
            }
            state.insertedRunId = 'run-new-1';
            return {
              select: () => ({
                single: async () => ({
                  data: { id: state.insertedRunId },
                  error: null,
                }),
              }),
            };
          },
        };
      }

      if (table === 'jobs') {
        return {
          insert: async () => ({
            error: state.insertJobSucceeds ? null : { message: 'job fail' },
          }),
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
  } as unknown as SupabaseClient<Database>;
}

// dispatchClientIntelRun verifies the client belongs to the org via a second
// chained query against `clients`. Re-export the verify fixture inline.
function makeFakeSupabaseWithVerify(state: FakeState) {
  return {
    from(table: string) {
      if (table === 'clients') {
        return {
          select(cols: string) {
            // The lookup-existing path uses select('id, name') then ilike
            if (cols === 'id, name') {
              return {
                eq() {
                  return {
                    ilike(_col: string, value: string) {
                      return {
                        limit() {
                          return {
                            maybeSingle: async () => {
                              const match = state.existingClients.find(
                                (c) => c.name.toLowerCase() === value.toLowerCase(),
                              );
                              return { data: match ?? null, error: null };
                            },
                          };
                        },
                      };
                    },
                  };
                },
              };
            }
            // The dispatch verify path uses select('id') then eq().eq().single()
            if (cols === 'id') {
              return {
                eq() {
                  return {
                    eq() {
                      return {
                        single: async () => {
                          const id = state.insertedClient?.id;
                          if (!id) return { data: null, error: { message: 'not found' } };
                          return { data: { id }, error: null };
                        },
                      };
                    },
                  };
                },
              };
            }
            throw new Error(`Unexpected select cols: ${cols}`);
          },
          insert(row: { name: string }) {
            const inserted: ClientRow = { id: 'client-new-1', name: row.name };
            state.insertedClient = inserted;
            return {
              select: () => ({
                single: async () => ({ data: inserted, error: null }),
              }),
            };
          },
        };
      }

      if (table === 'client_intel_runs') {
        return {
          insert() {
            if (!state.insertRunSucceeds) {
              return {
                select: () => ({
                  single: async () => ({ data: null, error: { message: 'fail' } }),
                }),
              };
            }
            state.insertedRunId = 'run-new-1';
            return {
              select: () => ({
                single: async () => ({
                  data: { id: state.insertedRunId },
                  error: null,
                }),
              }),
            };
          },
        };
      }

      if (table === 'jobs') {
        return {
          insert: async () => ({
            error: state.insertJobSucceeds ? null : { message: 'job fail' },
          }),
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
  } as unknown as SupabaseClient<Database>;
}

const ctx = { orgId: 'org-1', userId: 'user-1' };

describe('executeCreateClientAndResearch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('returns error when client_name is missing', async () => {
    const supabase = makeFakeSupabase({
      existingClients: [],
      insertRunSucceeds: true,
      insertJobSucceeds: true,
    });
    const result = await executeCreateClientAndResearch(supabase, ctx, {});
    expect(result.status).toBe('error');
  });

  test('returns error when client_name is too long', async () => {
    const supabase = makeFakeSupabase({
      existingClients: [],
      insertRunSucceeds: true,
      insertJobSucceeds: true,
    });
    const result = await executeCreateClientAndResearch(supabase, ctx, {
      client_name: 'x'.repeat(201),
    });
    expect(result.status).toBe('error');
  });

  test('returns "exists" when client_name matches existing client (case-insensitive)', async () => {
    const supabase = makeFakeSupabase({
      existingClients: [{ id: 'client-existing-1', name: 'Acme Corp' }],
      insertRunSucceeds: true,
      insertJobSucceeds: true,
    });
    const result = await executeCreateClientAndResearch(supabase, ctx, {
      client_name: 'acme corp',
    });
    expect(result.status).toBe('exists');
    if (result.status === 'exists') {
      expect(result.clientId).toBe('client-existing-1');
      expect(result.clientName).toBe('Acme Corp');
    }
  });

  test('creates client + dispatches run on new prospect', async () => {
    const state: FakeState = {
      existingClients: [],
      insertRunSucceeds: true,
      insertJobSucceeds: true,
    };
    const supabase = makeFakeSupabaseWithVerify(state);
    const result = await executeCreateClientAndResearch(supabase, ctx, {
      client_name: 'Globex Industries',
      website: 'https://globex.example',
      notes: 'Tipped by referral',
    });
    expect(result.status).toBe('dispatched');
    if (result.status === 'dispatched') {
      expect(result.clientName).toBe('Globex Industries');
      expect(result.runId).toBe('run-new-1');
      expect(result.clientId).toBe('client-new-1');
    }
    expect(state.insertedClient?.name).toBe('Globex Industries');
  });

  test('returns error when run insert fails', async () => {
    const state: FakeState = {
      existingClients: [],
      insertRunSucceeds: false,
      insertJobSucceeds: true,
    };
    const supabase = makeFakeSupabaseWithVerify(state);
    const result = await executeCreateClientAndResearch(supabase, ctx, {
      client_name: 'Initech',
    });
    expect(result.status).toBe('error');
  });

  test('returns error when job insert fails', async () => {
    const state: FakeState = {
      existingClients: [],
      insertRunSucceeds: true,
      insertJobSucceeds: false,
    };
    const supabase = makeFakeSupabaseWithVerify(state);
    const result = await executeCreateClientAndResearch(supabase, ctx, {
      client_name: 'Initech',
    });
    expect(result.status).toBe('error');
  });
});
