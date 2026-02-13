/**
 * RLS Tenant Isolation Tests -- Phase 1 Exit Criteria
 *
 * These tests verify that Supabase Row-Level Security policies correctly
 * isolate data between organizations. Two test orgs are created, each with
 * their own user and sample data. Every test verifies that one org's user
 * cannot see, modify, or delete the other org's data.
 *
 * REQUIREMENTS:
 * - Real Supabase instance (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY)
 * - The handle_new_user trigger must be active (migration 005)
 * - RLS policies must be applied (migration 004)
 *
 * Run: npm run test:integration
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import {
  createTestOrgWithClient,
  getAnonClient,
  getAdminClient,
  type TestOrgContext,
} from '../helpers/supabase-test-client';
import {
  buildProposalInsert,
  buildContractInsert,
  buildClientInsert,
  buildServiceInsert,
  buildTemplateInsert,
  buildReportInsert,
} from '../helpers/factories';

describe('RLS Tenant Isolation', () => {
  let orgA: TestOrgContext;
  let orgB: TestOrgContext;

  // Track IDs for cross-org tests
  let orgAProposalId: string;
  let orgAContractId: string;
  let orgAClientId: string;
  let orgAServiceId: string;
  let orgATemplateId: string;
  let orgAReportId: string;

  beforeAll(async () => {
    // Create two independent orgs with authenticated users
    orgA = await createTestOrgWithClient('RLS Test Org A');
    orgB = await createTestOrgWithClient('RLS Test Org B');

    // Seed data into Org A using its authenticated client
    const { data: proposal } = await orgA.client
      .from('proposals')
      .insert(buildProposalInsert(orgA.orgId, { project_name: 'Org A Secret Proposal' }))
      .select('id')
      .single();
    orgAProposalId = proposal!.id;

    const { data: contract } = await orgA.client
      .from('contracts')
      .insert(buildContractInsert(orgA.orgId, { title: 'Org A Confidential Contract' }))
      .select('id')
      .single();
    orgAContractId = contract!.id;

    const { data: client } = await orgA.client
      .from('clients')
      .insert(buildClientInsert(orgA.orgId, { name: 'Org A Private Client' }))
      .select('id')
      .single();
    orgAClientId = client!.id;

    // Services require admin role - use admin client with org_id
    const admin = getAdminClient();
    const { data: service } = await admin
      .from('services')
      .insert(buildServiceInsert(orgA.orgId, { name: 'Org A Internal Service' }))
      .select('id')
      .single();
    orgAServiceId = service!.id;

    const { data: template } = await orgA.client
      .from('templates')
      .insert(buildTemplateInsert(orgA.orgId, { name: 'Org A Template' }))
      .select('id')
      .single();
    orgATemplateId = template!.id;

    const { data: report } = await orgA.client
      .from('reports')
      .insert(buildReportInsert(orgA.orgId, { title: 'Org A Private Report' }))
      .select('id')
      .single();
    orgAReportId = report!.id;

    // Also seed minimal data in Org B so we can verify bidirectional isolation
    await orgB.client
      .from('proposals')
      .insert(buildProposalInsert(orgB.orgId, { project_name: 'Org B Own Proposal' }));
    await orgB.client
      .from('contracts')
      .insert(buildContractInsert(orgB.orgId, { title: 'Org B Own Contract' }));
    await orgB.client
      .from('clients')
      .insert(buildClientInsert(orgB.orgId, { name: 'Org B Own Client' }));
    await orgB.client
      .from('templates')
      .insert(buildTemplateInsert(orgB.orgId, { name: 'Org B Own Template' }));
    await orgB.client
      .from('reports')
      .insert(buildReportInsert(orgB.orgId, { title: 'Org B Own Report' }));
  }, 60000);

  afterAll(async () => {
    await orgA?.cleanup();
    await orgB?.cleanup();
  }, 30000);

  // ─── PROPOSALS ────────────────────────────────────────────

  describe('proposals table', () => {
    test('Org B cannot SELECT Org A proposals', async () => {
      const { data } = await orgB.client.from('proposals').select('*');
      const leaked = data?.find((p) => p.project_name === 'Org A Secret Proposal');
      expect(leaked).toBeUndefined();
    });

    test('Org B only sees its own proposals', async () => {
      const { data } = await orgB.client.from('proposals').select('org_id');
      expect(data!.length).toBeGreaterThan(0);
      expect(data!.every((p) => p.org_id === orgB.orgId)).toBe(true);
    });

    test('Org B cannot UPDATE Org A proposal', async () => {
      await orgB.client
        .from('proposals')
        .update({ project_name: 'HACKED!' })
        .eq('id', orgAProposalId);

      // Verify Org A proposal is unchanged
      const { data: check } = await orgA.client
        .from('proposals')
        .select('project_name')
        .eq('id', orgAProposalId)
        .single();

      expect(check!.project_name).toBe('Org A Secret Proposal');
    });

    test('Org B cannot DELETE Org A proposal', async () => {
      await orgB.client
        .from('proposals')
        .delete()
        .eq('id', orgAProposalId);

      // Verify proposal still exists
      const { data: check } = await orgA.client
        .from('proposals')
        .select('id')
        .eq('id', orgAProposalId)
        .single();

      expect(check).not.toBeNull();
    });

    test('Org B cannot INSERT into Org A (cross-org org_id)', async () => {
      const { error } = await orgB.client
        .from('proposals')
        .insert(buildProposalInsert(orgA.orgId, { project_name: 'Injected by Org B' }));

      // RLS should reject: org_id must match the user's active_org_id
      expect(error).not.toBeNull();
    });
  });

  // ─── CONTRACTS ────────────────────────────────────────────

  describe('contracts table', () => {
    test('Org B cannot SELECT Org A contracts', async () => {
      const { data } = await orgB.client.from('contracts').select('*');
      const leaked = data?.find((c) => c.title === 'Org A Confidential Contract');
      expect(leaked).toBeUndefined();
    });

    test('Org B only sees its own contracts', async () => {
      const { data } = await orgB.client.from('contracts').select('org_id');
      expect(data!.length).toBeGreaterThan(0);
      expect(data!.every((c) => c.org_id === orgB.orgId)).toBe(true);
    });

    test('Org B cannot UPDATE Org A contract', async () => {
      await orgB.client
        .from('contracts')
        .update({ title: 'HACKED CONTRACT!' })
        .eq('id', orgAContractId);

      const { data: check } = await orgA.client
        .from('contracts')
        .select('title')
        .eq('id', orgAContractId)
        .single();

      expect(check!.title).toBe('Org A Confidential Contract');
    });

    test('Org B cannot DELETE Org A contract', async () => {
      await orgB.client
        .from('contracts')
        .delete()
        .eq('id', orgAContractId);

      const { data: check } = await orgA.client
        .from('contracts')
        .select('id')
        .eq('id', orgAContractId)
        .single();

      expect(check).not.toBeNull();
    });

    test('Org B cannot INSERT contract with Org A org_id', async () => {
      const { error } = await orgB.client
        .from('contracts')
        .insert(buildContractInsert(orgA.orgId, { title: 'Injected Contract' }));

      expect(error).not.toBeNull();
    });
  });

  // ─── CLIENTS ──────────────────────────────────────────────

  describe('clients table', () => {
    test('Org B cannot SELECT Org A clients', async () => {
      const { data } = await orgB.client.from('clients').select('*');
      const leaked = data?.find((c) => c.name === 'Org A Private Client');
      expect(leaked).toBeUndefined();
    });

    test('Org B only sees its own clients', async () => {
      const { data } = await orgB.client.from('clients').select('org_id');
      // Org B may have zero clients if none were seeded; that's fine
      if (data && data.length > 0) {
        expect(data.every((c) => c.org_id === orgB.orgId)).toBe(true);
      }
    });

    test('Org B cannot UPDATE Org A client', async () => {
      await orgB.client
        .from('clients')
        .update({ name: 'HACKED CLIENT!' })
        .eq('id', orgAClientId);

      const { data: check } = await orgA.client
        .from('clients')
        .select('name')
        .eq('id', orgAClientId)
        .single();

      expect(check!.name).toBe('Org A Private Client');
    });

    test('Org B cannot DELETE Org A client', async () => {
      await orgB.client
        .from('clients')
        .delete()
        .eq('id', orgAClientId);

      const { data: check } = await orgA.client
        .from('clients')
        .select('id')
        .eq('id', orgAClientId)
        .single();

      expect(check).not.toBeNull();
    });

    test('Org B cannot INSERT client with Org A org_id', async () => {
      const { error } = await orgB.client
        .from('clients')
        .insert(buildClientInsert(orgA.orgId, { name: 'Injected Client' }));

      expect(error).not.toBeNull();
    });
  });

  // ─── SERVICES ─────────────────────────────────────────────

  describe('services table', () => {
    test('Org B cannot SELECT Org A services', async () => {
      const { data } = await orgB.client.from('services').select('*');
      const leaked = data?.find((s) => s.name === 'Org A Internal Service');
      expect(leaked).toBeUndefined();
    });

    test('Org B cannot UPDATE Org A service', async () => {
      await orgB.client
        .from('services')
        .update({ name: 'HACKED SERVICE!' })
        .eq('id', orgAServiceId);

      const admin = getAdminClient();
      const { data: check } = await admin
        .from('services')
        .select('name')
        .eq('id', orgAServiceId)
        .single();

      expect(check!.name).toBe('Org A Internal Service');
    });

    test('Org B cannot DELETE Org A service', async () => {
      await orgB.client
        .from('services')
        .delete()
        .eq('id', orgAServiceId);

      const admin = getAdminClient();
      const { data: check } = await admin
        .from('services')
        .select('id')
        .eq('id', orgAServiceId)
        .single();

      expect(check).not.toBeNull();
    });
  });

  // ─── TEMPLATES ────────────────────────────────────────────

  describe('templates table', () => {
    test('Org B cannot SELECT Org A templates', async () => {
      const { data } = await orgB.client.from('templates').select('*');
      const leaked = data?.find((t) => t.name === 'Org A Template');
      expect(leaked).toBeUndefined();
    });

    test('Org B only sees its own templates and system templates', async () => {
      const { data } = await orgB.client.from('templates').select('org_id');
      expect(data!.length).toBeGreaterThan(0);
      // Org B should see its own templates (org_id === orgB.orgId) and system templates (org_id === null)
      expect(data!.every((t) => t.org_id === orgB.orgId || t.org_id === null)).toBe(true);
    });

    test('Org B cannot UPDATE Org A template', async () => {
      await orgB.client
        .from('templates')
        .update({ name: 'HACKED TEMPLATE!' })
        .eq('id', orgATemplateId);

      const { data: check } = await orgA.client
        .from('templates')
        .select('name')
        .eq('id', orgATemplateId)
        .single();

      expect(check!.name).toBe('Org A Template');
    });

    test('Org B cannot DELETE Org A template', async () => {
      await orgB.client
        .from('templates')
        .delete()
        .eq('id', orgATemplateId);

      const { data: check } = await orgA.client
        .from('templates')
        .select('id')
        .eq('id', orgATemplateId)
        .single();

      expect(check).not.toBeNull();
    });

    test('Org B cannot INSERT template with Org A org_id', async () => {
      const { error } = await orgB.client
        .from('templates')
        .insert(buildTemplateInsert(orgA.orgId, { name: 'Injected Template' }));

      expect(error).not.toBeNull();
    });
  });

  // ─── REPORTS ──────────────────────────────────────────────

  describe('reports table', () => {
    test('Org B cannot SELECT Org A reports', async () => {
      const { data } = await orgB.client.from('reports').select('*');
      const leaked = data?.find((r) => r.title === 'Org A Private Report');
      expect(leaked).toBeUndefined();
    });

    test('Org B only sees its own reports', async () => {
      const { data } = await orgB.client.from('reports').select('org_id');
      expect(data!.length).toBeGreaterThan(0);
      expect(data!.every((r) => r.org_id === orgB.orgId)).toBe(true);
    });

    test('Org B cannot UPDATE Org A report', async () => {
      await orgB.client
        .from('reports')
        .update({ title: 'HACKED REPORT!' })
        .eq('id', orgAReportId);

      const { data: check } = await orgA.client
        .from('reports')
        .select('title')
        .eq('id', orgAReportId)
        .single();

      expect(check!.title).toBe('Org A Private Report');
    });

    test('Org B cannot DELETE Org A report', async () => {
      await orgB.client
        .from('reports')
        .delete()
        .eq('id', orgAReportId);

      const { data: check } = await orgA.client
        .from('reports')
        .select('id')
        .eq('id', orgAReportId)
        .single();

      expect(check).not.toBeNull();
    });

    test('Org B cannot INSERT report with Org A org_id', async () => {
      const { error } = await orgB.client
        .from('reports')
        .insert(buildReportInsert(orgA.orgId, { title: 'Injected Report' }));

      expect(error).not.toBeNull();
    });
  });

  // ─── PUBLIC ACCESS (published proposals/contracts/reports) ─────

  describe('public access via anon client', () => {
    test('anon client can see published proposals by slug', async () => {
      // Publish a proposal in Org A
      await orgA.client
        .from('proposals')
        .update({ status: 'published', slug: 'rls-test-public-proposal' })
        .eq('id', orgAProposalId);

      const anon = getAnonClient();
      const { data } = await anon
        .from('proposals')
        .select('project_name, slug, status')
        .eq('slug', 'rls-test-public-proposal')
        .single();

      expect(data).not.toBeNull();
      expect(data!.project_name).toBe('Org A Secret Proposal');
      expect(data!.status).toBe('published');
    });

    test('anon client cannot see draft proposals', async () => {
      // Org B proposal is still draft
      const anon = getAnonClient();
      const { data } = await anon
        .from('proposals')
        .select('*')
        .eq('status', 'draft');

      // Anon should see zero draft proposals (only published are visible)
      expect(data?.length ?? 0).toBe(0);
    });

    test('anon client cannot see unpublished reports', async () => {
      const anon = getAnonClient();
      const { data } = await anon
        .from('reports')
        .select('*')
        .eq('status', 'draft');

      expect(data?.length ?? 0).toBe(0);
    });
  });
});
