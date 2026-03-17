import { type APIRequestContext, expect } from '@playwright/test';

/** Prefix for all test-created data — used by teardown to identify cleanup targets */
export const SMOKE_PREFIX = '_SMOKE_';

interface ProposalOverrides {
  project_name?: string;
  client_name?: string;
  subtitle?: string;
}

interface ContractOverrides {
  title?: string;
  client_name?: string;
  content?: string;
}

interface TestEntity {
  id: string;
  cleanup: () => Promise<void>;
}

export async function createTestProposal(
  request: APIRequestContext,
  overrides?: ProposalOverrides,
): Promise<TestEntity> {
  const data = {
    project_name: `${SMOKE_PREFIX}TEST_PROPOSAL`,
    client_name: 'Smoke Test Client',
    subtitle: 'Automated smoke test — safe to delete',
    ...overrides,
  };

  const response = await request.post('/api/proposals', { data });
  expect(response.status()).toBe(201);
  const body = await response.json();
  expect(body.id).toBeTruthy();

  return {
    id: body.id,
    async cleanup() {
      await request.delete(`/api/proposals/${body.id}`);
    },
  };
}

export async function createTestContract(
  request: APIRequestContext,
  overrides?: ContractOverrides,
): Promise<TestEntity> {
  const data = {
    title: `${SMOKE_PREFIX}CONTRACT_TEST`,
    client_name: 'E2E Test Client',
    content: 'This is an automated e2e test contract. Please ignore.',
    ...overrides,
  };

  const response = await request.post('/api/contracts', { data });
  expect(response.status()).toBe(201);
  const body = await response.json();
  expect(body.id).toBeTruthy();

  return {
    id: body.id,
    async cleanup() {
      await request.delete(`/api/contracts/${body.id}`);
    },
  };
}
