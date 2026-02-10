/**
 * Cross-Tenant CRUD Isolation Tests
 *
 * These tests complement rls-policies.test.ts with broader cross-tenant
 * verification patterns. They test that operations through org-scoped
 * queries never leak data across organizations, and that the org_id
 * column is properly enforced.
 *
 * REQUIREMENTS: Same as rls-policies.test.ts (real Supabase credentials)
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import {
  createTestOrgWithClient,
  getAdminClient,
  type TestOrgContext,
} from '../helpers/supabase-test-client';
import {
  buildProposalInsert,
  buildContractInsert,
  buildClientInsert,
  buildTemplateInsert,
  buildReportInsert,
} from '../helpers/factories';

describe('Cross-Tenant CRUD Isolation', () => {
  let orgA: TestOrgContext;
  let orgB: TestOrgContext;

  beforeAll(async () => {
    orgA = await createTestOrgWithClient('Isolation Test Org A');
    orgB = await createTestOrgWithClient('Isolation Test Org B');
  }, 60000);

  afterAll(async () => {
    await orgA?.cleanup();
    await orgB?.cleanup();
  }, 30000);

  describe('full CRUD lifecycle isolation - proposals', () => {
    let proposalIdA: string;
    let proposalIdB: string;

    test('each org can create proposals in their own org', async () => {
      const { data: pA, error: errA } = await orgA.client
        .from('proposals')
        .insert(buildProposalInsert(orgA.orgId, { project_name: 'Isolation A Proposal' }))
        .select('id')
        .single();

      expect(errA).toBeNull();
      expect(pA).not.toBeNull();
      proposalIdA = pA!.id;

      const { data: pB, error: errB } = await orgB.client
        .from('proposals')
        .insert(buildProposalInsert(orgB.orgId, { project_name: 'Isolation B Proposal' }))
        .select('id')
        .single();

      expect(errB).toBeNull();
      expect(pB).not.toBeNull();
      proposalIdB = pB!.id;
    });

    test('org A sees exactly its own proposals', async () => {
      const { data } = await orgA.client.from('proposals').select('id, org_id');
      expect(data!.every((p) => p.org_id === orgA.orgId)).toBe(true);
      expect(data!.some((p) => p.id === proposalIdA)).toBe(true);
      expect(data!.some((p) => p.id === proposalIdB)).toBe(false);
    });

    test('org B sees exactly its own proposals', async () => {
      const { data } = await orgB.client.from('proposals').select('id, org_id');
      expect(data!.every((p) => p.org_id === orgB.orgId)).toBe(true);
      expect(data!.some((p) => p.id === proposalIdB)).toBe(true);
      expect(data!.some((p) => p.id === proposalIdA)).toBe(false);
    });

    test('each org can update only its own proposals', async () => {
      // Org A updates its own
      const { data: updated } = await orgA.client
        .from('proposals')
        .update({ project_name: 'Updated by A' })
        .eq('id', proposalIdA)
        .select('project_name')
        .single();

      expect(updated!.project_name).toBe('Updated by A');

      // Org A tries to update Org B's proposal (should silently fail)
      const { data: crossUpdate } = await orgA.client
        .from('proposals')
        .update({ project_name: 'CROSS ORG HACK' })
        .eq('id', proposalIdB)
        .select();

      expect(crossUpdate?.length ?? 0).toBe(0);

      // Verify B's proposal is unchanged via admin
      const admin = getAdminClient();
      const { data: bProposal } = await admin
        .from('proposals')
        .select('project_name')
        .eq('id', proposalIdB)
        .single();

      expect(bProposal!.project_name).toBe('Isolation B Proposal');
    });

    test('each org can delete only its own proposals', async () => {
      // Org B tries to delete Org A's proposal
      await orgB.client.from('proposals').delete().eq('id', proposalIdA);

      // Verify A's proposal still exists
      const { data: check } = await orgA.client
        .from('proposals')
        .select('id')
        .eq('id', proposalIdA);

      expect(check!.length).toBe(1);
    });
  });

  describe('full CRUD lifecycle isolation - clients', () => {
    let clientIdA: string;
    let clientIdB: string;

    test('each org can create clients in their own org', async () => {
      const { data: cA } = await orgA.client
        .from('clients')
        .insert(buildClientInsert(orgA.orgId, { name: 'Isolation Client A' }))
        .select('id')
        .single();
      clientIdA = cA!.id;

      const { data: cB } = await orgB.client
        .from('clients')
        .insert(buildClientInsert(orgB.orgId, { name: 'Isolation Client B' }))
        .select('id')
        .single();
      clientIdB = cB!.id;
    });

    test('org A cannot see Org B clients', async () => {
      const { data } = await orgA.client.from('clients').select('id, org_id');
      expect(data!.every((c) => c.org_id === orgA.orgId)).toBe(true);
      expect(data!.some((c) => c.id === clientIdB)).toBe(false);
    });

    test('org A cannot update Org B client', async () => {
      const { data: crossUpdate } = await orgA.client
        .from('clients')
        .update({ name: 'HACKED' })
        .eq('id', clientIdB)
        .select();

      expect(crossUpdate?.length ?? 0).toBe(0);
    });
  });

  describe('full CRUD lifecycle isolation - contracts', () => {
    let contractIdA: string;
    let contractIdB: string;

    test('each org can create contracts in their own org', async () => {
      const { data: cA } = await orgA.client
        .from('contracts')
        .insert(buildContractInsert(orgA.orgId, { title: 'Isolation Contract A' }))
        .select('id')
        .single();
      contractIdA = cA!.id;

      const { data: cB } = await orgB.client
        .from('contracts')
        .insert(buildContractInsert(orgB.orgId, { title: 'Isolation Contract B' }))
        .select('id')
        .single();
      contractIdB = cB!.id;
    });

    test('org A cannot see Org B contracts', async () => {
      const { data } = await orgA.client.from('contracts').select('id, org_id');
      expect(data!.every((c) => c.org_id === orgA.orgId)).toBe(true);
      expect(data!.some((c) => c.id === contractIdB)).toBe(false);
    });

    test('org A cannot update Org B contract', async () => {
      const { data: crossUpdate } = await orgA.client
        .from('contracts')
        .update({ title: 'HACKED' })
        .eq('id', contractIdB)
        .select();

      expect(crossUpdate?.length ?? 0).toBe(0);
    });
  });

  describe('org_id enforcement on INSERT', () => {
    test('cannot create proposal with mismatched org_id', async () => {
      const { error } = await orgA.client
        .from('proposals')
        .insert(buildProposalInsert(orgB.orgId));

      expect(error).not.toBeNull();
    });

    test('cannot create contract with mismatched org_id', async () => {
      const { error } = await orgA.client
        .from('contracts')
        .insert(buildContractInsert(orgB.orgId));

      expect(error).not.toBeNull();
    });

    test('cannot create client with mismatched org_id', async () => {
      const { error } = await orgA.client
        .from('clients')
        .insert(buildClientInsert(orgB.orgId));

      expect(error).not.toBeNull();
    });

    test('cannot create template with mismatched org_id', async () => {
      const { error } = await orgA.client
        .from('templates')
        .insert({
          org_id: orgB.orgId,
          name: 'Injected Template',
          description: 'Test',
          type: 'proposal',
          data: {},
        });

      expect(error).not.toBeNull();
    });

    test('cannot create report with mismatched org_id', async () => {
      const { error } = await orgA.client
        .from('reports')
        .insert(buildReportInsert(orgB.orgId));

      expect(error).not.toBeNull();
    });
  });
});
