-- Migration 021: Security hardening
-- Created: 2026-02-21
-- Fixes: org_brain CHECK constraint, stripe_webhook_events RLS,
--        RPC service_role guards, SECURITY DEFINER search_path,
--        invite_codes atomic claim support

-- ═══════════════════════════════════════════════════════════════
-- 1. Fix org_brain CHECK constraint — add 'company_profile'
--    The Magic Onboarding feature inserts content_type='company_profile'
--    but the original CHECK only allowed 5 types. This caused silent
--    INSERT failures that broke the entire onboarding flow.
-- ═══════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════
-- 0. Add used_by_email to invite_codes for atomic claim pattern
--    The signup flow now claims the code BEFORE creating the user,
--    so we need a column to record who claimed it (email) before
--    the user ID exists.
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE invite_codes ADD COLUMN IF NOT EXISTS used_by_email TEXT;

-- Also reset any codes that got stuck in a bad state during testing
-- (used_at set but no actual user created)
UPDATE invite_codes
SET used_at = NULL, used_by = NULL
WHERE used_at IS NOT NULL AND used_by IS NULL;

-- ═══════════════════════════════════════════════════════════════
-- 1. Fix org_brain CHECK constraint — add 'company_profile'
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE org_brain DROP CONSTRAINT IF EXISTS org_brain_content_type_check;
ALTER TABLE org_brain ADD CONSTRAINT org_brain_content_type_check
  CHECK (content_type IN (
    'service', 'pricing', 'voice', 'case_study', 'proposal_pattern',
    'company_profile'
  ));

-- ═══════════════════════════════════════════════════════════════
-- 2. Enable RLS on stripe_webhook_events
--    This table had NO RLS — any authenticated user could read/write
--    webhook event IDs, enabling DoS on billing by pre-inserting IDs.
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE stripe_webhook_events ENABLE ROW LEVEL SECURITY;
-- No policies needed: service_role (webhook handler) bypasses RLS.
-- All other roles are denied by default when RLS is enabled with no policies.
-- check_rls: enabled

-- ═══════════════════════════════════════════════════════════════
-- 3. Restrict claim_next_brain_proposal() to service_role only
--    Previously any authenticated user could call this RPC to claim
--    and lock proposals from ANY organization.
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION claim_next_brain_proposal()
RETURNS SETOF proposals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only the worker (service_role) may claim proposals
  IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
     AND current_setting('role', true) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Forbidden: only service_role may call claim_next_brain_proposal()';
  END IF;

  RETURN QUERY
  UPDATE proposals
  SET brain_status = 'processing'
  WHERE id = (
    SELECT id
    FROM proposals
    WHERE brain_status = 'queued'
    ORDER BY created_at ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING *;
END;
$$;

-- ═══════════════════════════════════════════════════════════════
-- 4. Restrict claim_next_job() to service_role only
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION claim_next_job(p_job_types text[] DEFAULT ARRAY['generate_proposal', 'parse_readme'])
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_job_id uuid;
BEGIN
  -- Only the worker (service_role) may claim jobs
  IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
     AND current_setting('role', true) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Forbidden: only service_role may call claim_next_job()';
  END IF;

  SELECT id INTO v_job_id FROM jobs
  WHERE status = 'queued' AND job_type = ANY(p_job_types)
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  IF v_job_id IS NOT NULL THEN
    UPDATE jobs SET status = 'running', claimed_at = now(), updated_at = now()
    WHERE id = v_job_id;
  END IF;

  RETURN v_job_id;
END;
$$;

-- ═══════════════════════════════════════════════════════════════
-- 5. Fix SECURITY DEFINER search_path on active_org_id() and has_role()
--    Without SET search_path, these are vulnerable to search path injection.
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.active_org_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT active_org_id FROM profiles WHERE id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.has_role(required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM org_members
    WHERE profile_id = auth.uid()
      AND org_id = public.active_org_id()
      AND role IN (
        CASE required_role
          WHEN 'viewer' THEN 'owner'
          WHEN 'member' THEN 'owner'
          WHEN 'admin' THEN 'owner'
          WHEN 'owner' THEN 'owner'
        END,
        CASE required_role
          WHEN 'viewer' THEN 'admin'
          WHEN 'member' THEN 'admin'
          WHEN 'admin' THEN 'admin'
          ELSE NULL
        END,
        CASE required_role
          WHEN 'viewer' THEN 'member'
          WHEN 'member' THEN 'member'
          ELSE NULL
        END,
        CASE required_role
          WHEN 'viewer' THEN 'viewer'
          ELSE NULL
        END
      )
  )
$$;
