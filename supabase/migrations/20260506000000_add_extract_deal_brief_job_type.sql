-- Migration: 20260506000000_add_extract_deal_brief_job_type
-- Purpose:   Upload Docs flow PR 2 (feat/extract-deal-brief-worker). Adds the
--            extract_deal_brief job type so the proposal worker can claim and
--            run extraction jobs enqueued from /proposals/new/upload Step 2.
--            Also extends claim_next_job() default array so newly-enqueued
--            jobs of this type are picked up automatically without callers
--            needing to pass an explicit p_job_types array.
-- Scope:     Additive. Two object changes (CHECK constraint + RPC body) and
--            both are metadata-only on Postgres for the small jobs table.
-- Depends on: supabase/migrations/20260502000000_add_client_intel_tables.sql
--             (adds Spine-2 job types and the current claim_next_job body).

-- =====================================================
-- 1. jobs.job_type CHECK — add extract_deal_brief
-- =====================================================
ALTER TABLE public.jobs DROP CONSTRAINT IF EXISTS jobs_job_type_check;
ALTER TABLE public.jobs ADD CONSTRAINT jobs_job_type_check CHECK (
  job_type = ANY (ARRAY[
    'generate_proposal'::text,
    'parse_readme'::text,
    'extract_text'::text,
    'generate_contract'::text,
    'collect_sources'::text,
    'extract_intel'::text,
    'apply_industry_pack'::text,
    'score_intel'::text,
    'await_human_review'::text,
    'write_memory'::text,
    'extract_deal_brief'::text
  ])
);


-- =====================================================
-- 2. claim_next_job RPC — extend default array with extract_deal_brief
-- =====================================================
-- extract_text and generate_contract remain off the default list (preserved
-- from prior migrations). Only extract_deal_brief is added here.
CREATE OR REPLACE FUNCTION public.claim_next_job(
  p_job_types text[] DEFAULT ARRAY[
    'generate_proposal'::text,
    'parse_readme'::text,
    'collect_sources'::text,
    'extract_intel'::text,
    'apply_industry_pack'::text,
    'score_intel'::text,
    'await_human_review'::text,
    'write_memory'::text,
    'extract_deal_brief'::text
  ]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  DECLARE v_job_id uuid;
  BEGIN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND current_setting('role', true) IS DISTINCT FROM 'service_role' THEN
      RAISE EXCEPTION 'Forbidden: only service_role may call claim_next_job()';
    END IF;
    SELECT id INTO v_job_id FROM jobs
    WHERE status = 'queued' AND job_type = ANY(p_job_types)
    ORDER BY created_at ASC LIMIT 1 FOR UPDATE SKIP LOCKED;
    IF v_job_id IS NOT NULL THEN
      UPDATE jobs SET status = 'running', claimed_at = now(), updated_at = now()
      WHERE id = v_job_id;
    END IF;
    RETURN v_job_id;
  END;
$function$;
