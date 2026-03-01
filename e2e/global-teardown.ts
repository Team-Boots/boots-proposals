import { test as teardown } from '@playwright/test';

teardown('clean up smoke test data', async ({ request }) => {
  // Delete all proposals created by the smoke test org
  const proposalsRes = await request.get('/api/proposals');
  if (proposalsRes.ok()) {
    const proposals = await proposalsRes.json();
    for (const p of proposals) {
      await request.delete(`/api/proposals/${p.id}`);
    }
  }

  // Delete all contracts created by the smoke test org
  const contractsRes = await request.get('/api/contracts');
  if (contractsRes.ok()) {
    const contracts = await contractsRes.json();
    for (const c of contracts) {
      await request.delete(`/api/contracts/${c.id}`);
    }
  }
});
