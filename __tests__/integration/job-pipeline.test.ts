/**
 * Job Pipeline Integration Tests
 *
 * Tests the full job lifecycle against real Supabase:
 * - CHECK constraint accepts all valid job types
 * - claim_next_job() RPC claims all job types
 * - RLS isolation between orgs
 *
 * REQUIREMENTS: Real Supabase credentials in .env.local
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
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
    test('claims a queued generate_proposal job', async () => {
      const admin = getAdminClient();

      // Insert a queued job directly with admin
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

      // Claim via RPC
      const { data: claimedId, error } = await admin.rpc('claim_next_job');
      expect(error).toBeNull();
      expect(claimedId).not.toBeNull();

      // Verify the claimed job is now running
      const { data: job } = await admin
        .from('jobs')
        .select('id, status')
        .eq('id', claimedId)
        .single();

      expect(job).not.toBeNull();
      expect(job!.status).toBe('running');

      // Clean up: mark completed so it doesn't interfere
      await admin.from('jobs').update({ status: 'completed' }).eq('id', claimedId);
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

      // Claim via RPC
      const { data: claimedId, error } = await admin.rpc('claim_next_job');
      expect(error).toBeNull();
      expect(claimedId).not.toBeNull();

      // Verify
      const { data: job } = await admin
        .from('jobs')
        .select('id, status, job_type')
        .eq('id', claimedId)
        .single();

      expect(job!.status).toBe('running');

      // Clean up
      await admin.from('jobs').update({ status: 'completed' }).eq('id', claimedId);
    });

    test('returns null when no queued jobs exist', async () => {
      const admin = getAdminClient();

      // Ensure no queued jobs (mark all existing as completed)
      await admin.from('jobs').update({ status: 'completed' }).eq('status', 'queued');

      const { data: claimedId, error } = await admin.rpc('claim_next_job');
      expect(error).toBeNull();
      expect(claimedId).toBeNull();
    });

    test('skips non-queued jobs', async () => {
      const admin = getAdminClient();

      // Ensure clean state
      await admin.from('jobs').update({ status: 'completed' }).eq('status', 'queued');

      // Insert a job that's already running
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

      // Ensure clean state
      await admin.from('jobs').update({ status: 'completed' }).eq('status', 'queued');

      // Insert two jobs with slight delay to ensure ordering
      const { data: first } = await admin
        .from('jobs')
        .insert({
          org_id: orgA.orgId,
          created_by: orgA.userId,
          job_type: 'generate_proposal',
          payload: { notes: 'First job' },
        })
        .select('id')
        .single();

      // Small delay to ensure different timestamps
      await new Promise((r) => setTimeout(r, 50));

      await admin.from('jobs').insert({
        org_id: orgA.orgId,
        created_by: orgA.userId,
        job_type: 'generate_proposal',
        payload: { notes: 'Second job' },
      });

      const { data: claimedId } = await admin.rpc('claim_next_job');
      expect(claimedId).toBe(first!.id);

      // Clean up both
      await admin.from('jobs').update({ status: 'completed' }).eq('status', 'queued');
      await admin.from('jobs').update({ status: 'completed' }).eq('id', claimedId);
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
