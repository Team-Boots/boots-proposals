-- Migration 025: Smoke Test Org for Automated E2E Testing
-- Creates a dedicated org for Playwright smoke tests.
-- The Auth user was created via the Supabase Auth Admin API (not SQL).
-- Auth user: smoke-test@bootsagentai.com (id: 55a503b9-60c1-4592-b89c-a19005841c02)

INSERT INTO organizations (id, name, slug, plan, is_test, completed_onboarding)
VALUES (
  'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeee01',
  '_SMOKE_TEST_ORG',
  'smoke-test-org',
  'free',
  true,
  true
)
ON CONFLICT (id) DO NOTHING;
