-- ============================================================================
-- Fix: Supabase security advisor warnings
--
-- Resolves:
--   function_search_path_mutable  — set_updated_at, match_client_intelligence
--   anon_security_definer_function_executable   — 9 functions
--   authenticated_security_definer_function_executable — same 9 functions
--
-- Not addressed here: extension_in_public (vector). The live DB has the
-- vector extension in public because it pre-dates the migrations/IF NOT EXISTS
-- guard. Relocating it requires DROP EXTENSION CASCADE which would destroy all
-- vector columns. Deferred to Supabase support.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- A. Fix mutable search_path
-- ----------------------------------------------------------------------------

-- Trigger function: only uses now() (pg_catalog) and trigger row context —
-- safe to lock down to an empty search_path.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Vector search function: ALTER FUNCTION avoids referencing the vector type
-- in the migration runner's search_path (which doesn't include extensions).
-- pg_get_function_identity_arguments resolves the signature dynamically from
-- the live catalog, so this is safe even if the type schema changes.
DO $$
DECLARE
  fn_oid oid;
BEGIN
  SELECT oid INTO fn_oid
  FROM   pg_proc
  WHERE  proname = 'match_client_intelligence'
    AND  pronamespace = 'public'::regnamespace;
  IF fn_oid IS NOT NULL THEN
    EXECUTE format(
      'ALTER FUNCTION public.match_client_intelligence(%s) SET search_path = public',
      pg_get_function_identity_arguments(fn_oid)
    );
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- B. RLS helper functions — revoke anon, keep authenticated
--    These are evaluated on every authenticated query via RLS policies;
--    authenticated MUST retain EXECUTE. Anon has no legitimate use.
-- ----------------------------------------------------------------------------

REVOKE EXECUTE ON FUNCTION public.active_org_id()   FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_role(text)     FROM anon;

-- user_org_ids has no migration file (created outside tracked migrations).
-- Guard with IF EXISTS so this migration applies safely in local/CI envs.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'user_org_ids'
  ) THEN
    REVOKE EXECUTE ON FUNCTION public.user_org_ids() FROM anon;
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- C. Worker / service-role-only functions
--    Revoke from PUBLIC (removes default all-roles grant), re-grant to
--    service_role. Both worker services already use the service_role key.
-- ----------------------------------------------------------------------------

-- Worker job queue — boots-proposal-worker (worker/src/jobs.ts)
REVOKE EXECUTE ON FUNCTION public.claim_next_job(text[])      FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.claim_next_job(text[])      TO service_role;

-- AI brain job queue — boots-brain/db.py
REVOKE EXECUTE ON FUNCTION public.claim_next_brain_proposal() FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.claim_next_brain_proposal() TO service_role;

-- Deal outcome writer — app/api/proposals/[id]/outcome/route.ts (supabaseAdmin)
REVOKE EXECUTE ON FUNCTION public.update_deal_outcome(uuid, text, text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.update_deal_outcome(uuid, text, text) TO service_role;

-- Agent memory search — untracked, uses vector type. Dynamic SQL avoids
-- needing to resolve the vector type in the migration runner's search_path.
DO $$
DECLARE
  fn_oid oid;
  fn_sig text;
BEGIN
  SELECT p.oid, pg_get_function_identity_arguments(p.oid)
  INTO   fn_oid, fn_sig
  FROM   pg_proc p
  JOIN   pg_namespace n ON n.oid = p.pronamespace
  WHERE  n.nspname = 'public' AND p.proname = 'match_agent_memory'
  LIMIT  1;
  IF fn_oid IS NOT NULL THEN
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.match_agent_memory(%s) FROM PUBLIC', fn_sig);
    EXECUTE format('GRANT  EXECUTE ON FUNCTION public.match_agent_memory(%s) TO service_role', fn_sig);
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- D. Trigger and admin functions — revoke from PUBLIC, no re-grant needed
--    Triggers are invoked by the PostgreSQL trigger mechanism and do not
--    require EXECUTE privilege on the invoking role.
-- ----------------------------------------------------------------------------

-- Auth trigger: provisioned via on_auth_user_created trigger, not RPC.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;

-- Admin utility — untracked function, guard with IF EXISTS.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'rls_auto_enable'
  ) THEN
    REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC;
  END IF;
END $$;
