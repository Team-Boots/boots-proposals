-- ============================================================
-- CLEANUP PILOT/TEST DATA FROM PRODUCTION
-- ============================================================
-- Run this manually via Supabase SQL Editor.
-- Review the SELECT counts FIRST before running the DELETEs.
-- ============================================================

-- ── Step 0: Preview what will be deleted ─────────────────────
-- Run these SELECT queries first to verify scope.

-- Test users (emails containing 'test', '@test.local', or pilot-specific patterns)
SELECT id, email, created_at
FROM auth.users
WHERE email LIKE '%@test.local'
   OR email LIKE '%test-%@%'
   OR email LIKE '%pilot%@%'
ORDER BY created_at;

-- Organizations created by test users
SELECT o.id, o.name, o.created_at, o.is_test
FROM organizations o
WHERE o.is_test = true
   OR o.id IN (
     SELECT om.org_id FROM org_members om
     JOIN auth.users u ON u.id = om.profile_id
     WHERE u.email LIKE '%@test.local'
        OR u.email LIKE '%test-%@%'
        OR u.email LIKE '%pilot%@%'
   )
ORDER BY o.created_at;

-- ── Step 1: Delete dependent data (child tables first) ──────
-- Uncomment and run these ONLY after verifying the SELECTs above.

/*
-- Collect test org IDs into a CTE for safety
WITH test_orgs AS (
  SELECT o.id FROM organizations o
  WHERE o.is_test = true
     OR o.id IN (
       SELECT om.org_id FROM org_members om
       JOIN auth.users u ON u.id = om.profile_id
       WHERE u.email LIKE '%@test.local'
          OR u.email LIKE '%test-%@%'
          OR u.email LIKE '%pilot%@%'
     )
),
test_users AS (
  SELECT id FROM auth.users
  WHERE email LIKE '%@test.local'
     OR email LIKE '%test-%@%'
     OR email LIKE '%pilot%@%'
)

-- Delete in dependency order (children first)
DELETE FROM page_views WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM audit_log WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM org_brain WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM jobs WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM reports WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM contracts WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM proposals WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM clients WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM services WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM invoices WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM subscriptions WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM org_members WHERE org_id IN (SELECT id FROM test_orgs);
DELETE FROM profiles WHERE id IN (SELECT id FROM test_users);
DELETE FROM organizations WHERE id IN (SELECT id FROM test_orgs);
*/

-- ── Step 2: Delete test auth users ──────────────────────────
-- This must be done via Supabase Dashboard > Authentication > Users
-- or via the admin API. SQL cannot delete from auth.users directly
-- in hosted Supabase (it's a separate schema with restricted access).
--
-- Alternative: Use the Supabase JS admin client:
--   const { error } = await supabase.auth.admin.deleteUser(userId);
--
-- Or run this if you have superuser access:
/*
DELETE FROM auth.users
WHERE email LIKE '%@test.local'
   OR email LIKE '%test-%@%'
   OR email LIKE '%pilot%@%';
*/

-- ── Step 3: Verify cleanup ──────────────────────────────────
-- Run these after cleanup to confirm everything is gone.

SELECT count(*) as remaining_test_orgs FROM organizations WHERE is_test = true;
SELECT count(*) as remaining_test_users FROM auth.users
WHERE email LIKE '%@test.local' OR email LIKE '%test-%@%' OR email LIKE '%pilot%@%';
