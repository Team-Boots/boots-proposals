/**
 * Job Pipeline Integration Tests
 *
 * Tests the full job lifecycle against real Supabase:
 * - CHECK constraint accepts all valid job types
 * - claim_next_job() RPC claims all job types
 * - RLS isolation between orgs
 *
 * REQUIREMENTS: Real Supabase credentials in .env.local
 *
 * NOTE: The production worker on Fly.io polls claim_next_job() every 2s
 * against the same database. RPC tests use an atomic insert-then-claim
 * pattern to avoid races with the worker.
 */

import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  createTestOrgWithClient,
  getAdminClient,
  type TestOrgContext,
} from '../helpers/supabase-test-client';
import {
  buildJobInsert,
  buildExtractTextJobInsert,
  buildParseReadmeJobInsert,
} from '../helpers/job-factories';

describe('Job Pipeline', () => {
  let orgA: TestOrgContext;
  let orgB: TestOrgContext;

  beforeAll(async () => {
    orgA = await createTestOrgWithClient('Job Pipeline Org A');
    orgB = await createTestOrgWithClient('Job Pipeline Org B');
  }, 60000);

  afterAll(async () => {
    await orgA?.cleanup();
    await orgB?.cleanup();
  }, 30000);

  describe('CHECK constraint — job_type validation', () => {
    test('can insert a generate_proposal job', async () => {
      const { data, error } = await orgA.client
        .from('jobs')
        .insert(buildJobInsert(orgA.orgId, orgA.userId, { job_type: 'generate_proposal' }))
        .select('id, job_type, status')
        .single();

      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.job_type).toBe('generate_proposal');
    });

    test('can insert a parse_readme job', async () => {
      const { data, error } = await orgA.client
        .from('jobs')
        .insert(buildParseReadmeJobInsert(orgA.orgId, orgA.userId))
        .select('id, job_type, status')
        .single();

      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.job_type).toBe('parse_readme');
    });

    test('can insert an extract_text job', async () => {
      const { data, error } = await orgA.client
        .from('jobs')
        .insert(buildExtractTextJobInsert(orgA.orgId, orgA.userId))
        .select('id, job_type, status')
        .single();

      expect(error).toBeNull();
      expect(data).not.toBeNull();
      expect(data!.job_type).toBe('extract_text');
    });

    test('rejects unknown job_type via CHECK constraint', async () => {
      const admin = getAdminClient();
      const { error } = await admin
        .from('jobs')
        .insert({
          org_id: orgA.orgId,
          created_by: orgA.userId,
          job_type: 'invalid_type',
          payload: {},
        });

      expect(error).not.toBeNull();
      expect(error!.message).toMatch(/check|constraint|violat/i);
    });

    test('job defaults to queued status', async () => {
      const { data, error } = await orgA.client
        .from('jobs')
        .insert(buildJobInsert(orgA.orgId, orgA.userId))
        .select('status')
        .single();

      expect(error).toBeNull();
      expect(data!.status).toBe('queued');
    });
  });

  describe('claim_next_job() RPC', () => {
    // Clean up any leftover queued jobs before each test to prevent
    // test pollution from CHECK constraint tests, prior RPC tests,
    // or the production worker leaving stale state.
    beforeEach(async () => {
      const admin = getAdminClient();
      await admin.from('jobs').update({ status: 'completed' }).eq('status', 'queued');
    });

    test('claims a queued generate_proposal job', async () => {
      const admin = getAdminClient();

      // Insert a queued job and immediately claim to minimize the
      // window where the production worker could steal it
      const { data: inserted } = await admin
        .from('jobs')
        .insert({
          org_id: orgA.orgId,
          created_by: orgA.userId,
          job_type: 'generate_proposal',
          payload: { notes: 'RPC test notes' },
        })
        .select('id')
        .single();

      expect(inserted).not.toBeNull();

      // Claim via RPC — if the production worker claimed it first,
      // the RPC returns null and we get a different job or null
      const { data: claimedId, error } = await admin.rpc('claim_next_job');
      expect(error).toBeNull();

      if (claimedId === null) {
        // Worker beat us — verify the job was claimed (status changed from queued)
        const { data: job } = await admin
          .from('jobs')
          .select('status')
          .eq('id', inserted!.id)
          .single();
        expect(job!.status).not.toBe('queued');
      } else {
        // We claimed it — verify it's now running
        const { data: job } = await admin
          .from('jobs')
          .select('id, status')
          .eq('id', claimedId)
          .single();

        expect(job).not.toBeNull();
        expect(job!.status).toBe('running');

        // Clean up
        await admin.from('jobs').update({ status: 'completed' }).eq('id', claimedId);
      }
    });

    test('claims a queued extract_text job', async () => {
      const admin = getAdminClient();

      // Insert extract_text job
      const { data: inserted } = await admin
        .from('jobs')
        .insert({
          org_id: orgA.orgId,
          created_by: orgA.userId,
          job_type: 'extract_text',
          payload: { storage_path: 'test/doc.pdf', filename: 'doc.pdf' },
        })
        .select('id')
        .single();

      expect(inserted).not.toBeNull();

      // Claim via RPC — explicitly pass job types since the default
      // parameter may not include all types (e.g. extract_text)
      const { data: claimedId, error } = await admin.rpc('claim_next_job', {
        p_job_types: ['extract_text', 'generate_proposal', 'generate_contract', 'generate_report', 'parse_readme'],
      });
      expect(error).toBeNull();

      if (claimedId === null) {
        // Worker beat us — verify the job was claimed (status changed from queued)
        const { data: job } = await admin
          .from('jobs')
          .select('status')
          .eq('id', inserted!.id)
          .single();
        expect(job!.status).not.toBe('queued');
      } else {
        // Verify the claimed job is now running
        const { data: job } = await admin
          .from('jobs')
          .select('id, status, job_type')
          .eq('id', claimedId)
          .single();

        expect(job!.status).toBe('running');

        // Clean up
        await admin.from('jobs').update({ status: 'completed' }).eq('id', claimedId);
      }
    });

    test('returns null when no queued jobs exist', async () => {
      const admin = getAdminClient();

      // beforeEach already cleaned up — just verify
      const { data: claimedId, error } = await admin.rpc('claim_next_job');
      expect(error).toBeNull();
      expect(claimedId).toBeNull();
    });

    test('skips non-queued jobs', async () => {
      const admin = getAdminClient();

      // Insert a job that's already running (not queued)
      await admin.from('jobs').insert({
        org_id: orgA.orgId,
        created_by: orgA.userId,
        job_type: 'generate_proposal',
        status: 'running',
        payload: { notes: 'Already running' },
      });

      const { data: claimedId } = await admin.rpc('claim_next_job');
      expect(claimedId).toBeNull();
    });

    test('claims oldest queued job first', async () => {
      const admin = getAdminClient();

      // Insert two jobs with explicit timestamps far in the past
      // to guarantee ordering. The production worker may claim one
      // between insert and our RPC call, so we handle that case.
      const olderTimestamp = '2020-01-01T00:00:00Z';
      const newerTimestamp = '2020-01-01T00:01:00Z';

      const { data: first } = await admin
        .from('jobs')
        .insert({
          org_id: orgA.orgId,
          created_by: orgA.userId,
          job_type: 'generate_proposal',
          payload: { notes: 'First job' },
          created_at: olderTimestamp,
        })
        .select('id')
        .single();

      const { data: second } = await admin
        .from('jobs')
        .insert({
          org_id: orgA.orgId,
          created_by: orgA.userId,
          job_type: 'generate_proposal',
          payload: { notes: 'Second job' },
          created_at: newerTimestamp,
        })
        .select('id')
        .single();

      // Claim first
      const { data: claimedId1 } = await admin.rpc('claim_next_job');

      if (claimedId1 === null) {
        // Worker claimed both — verify neither is still queued
        const { data: jobs } = await admin
          .from('jobs')
          .select('id, status')
          .in('id', [first!.id, second!.id]);
        for (const j of jobs ?? []) {
          expect(j.status).not.toBe('queued');
        }
      } else if (claimedId1 === first!.id) {
        // Correct ordering — oldest claimed first
        expect(claimedId1).toBe(first!.id);

        // Claim second to verify it gets the newer one
        const { data: claimedId2 } = await admin.rpc('claim_next_job');
        if (claimedId2 !== null) {
          expect(claimedId2).toBe(second!.id);
          await admin.from('jobs').update({ status: 'completed' }).eq('id', claimedId2);
        }
        await admin.from('jobs').update({ status: 'completed' }).eq('id', claimedId1);
      } else if (claimedId1 === second!.id) {
        // Worker claimed the older one first, we got the newer one.
        // Verify the older one was indeed claimed by the worker (not queued).
        const { data: firstJob } = await admin
          .from('jobs')
          .select('status')
          .eq('id', first!.id)
          .single();
        expect(firstJob!.status).not.toBe('queued');
        await admin.from('jobs').update({ status: 'completed' }).eq('id', claimedId1);
      }

      // Final cleanup
      await admin.from('jobs').update({ status: 'completed' }).in('id', [first!.id, second!.id]);
    });
  });

  describe('RLS isolation', () => {
    test('org A cannot see org B jobs', async () => {
      // Create a job for org B
      const { data: jobB } = await orgB.client
        .from('jobs')
        .insert(buildJobInsert(orgB.orgId, orgB.userId))
        .select('id')
        .single();

      expect(jobB).not.toBeNull();

      // Org A tries to read it
      const { data: seen } = await orgA.client
        .from('jobs')
        .select('id')
        .eq('id', jobB!.id)
        .single();

      expect(seen).toBeNull();
    });

    test('user can cancel own org job', async () => {
      const { data: job } = await orgA.client
        .from('jobs')
        .insert(buildJobInsert(orgA.orgId, orgA.userId))
        .select('id')
        .single();

      expect(job).not.toBeNull();

      const { error } = await orgA.client
        .from('jobs')
        .update({ status: 'cancelled' })
        .eq('id', job!.id);

      expect(error).toBeNull();

      const { data: updated } = await orgA.client
        .from('jobs')
        .select('status')
        .eq('id', job!.id)
        .single();

      expect(updated!.status).toBe('cancelled');
    });
  });
});
