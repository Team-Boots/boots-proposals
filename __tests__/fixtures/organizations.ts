/** Test organization fixtures for use with admin client seeding. */

export const TEST_ORG_A = {
  name: 'Test Org Alpha',
  slug: 'test-org-alpha',
  plan: 'professional' as const,
};

export const TEST_ORG_B = {
  name: 'Test Org Beta',
  slug: 'test-org-beta',
  plan: 'starter' as const,
};

export const TEST_ORG_FREE = {
  name: 'Test Org Free Tier',
  slug: 'test-org-free',
  plan: 'free' as const,
};
