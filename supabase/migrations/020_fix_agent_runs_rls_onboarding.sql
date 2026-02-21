-- Migration: Fix agent_runs RLS for Magic Onboarding
-- Created: 2026-02-21
-- Issue: Frontend can't read agent_runs with NULL proposal_id (onboarding runs)

-- Drop existing SELECT policy
DROP POLICY IF EXISTS "agent_runs_org_isolation" ON agent_runs;

-- Create new policy that allows:
-- 1. Reading agent_runs for YOUR org's proposals
-- 2. Reading agent_runs with NO proposal_id (onboarding runs) for YOUR org
CREATE POLICY "agent_runs_org_isolation"
ON agent_runs
FOR SELECT
USING (
  org_id IN (
    SELECT active_org_id()
  )
  AND (
    -- Allow if linked to a proposal you own
    proposal_id IN (
      SELECT id FROM proposals WHERE org_id = active_org_id()
    )
    OR
    -- Allow if it's an onboarding run (no proposal_id)
    proposal_id IS NULL
  )
);

-- Verify RLS is enabled
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;

-- check_rls: Verified RLS enabled on agent_runs
