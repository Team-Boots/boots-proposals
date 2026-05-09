-- Migration: 20260514000002_add_render_signed_pdf_job_type
-- Purpose:   Onboarding handoff (PR E) — adds the render_signed_pdf job type
--            so the worker can render and store signed-proposal PDFs
--            asynchronously after a successful sign. Also extends the
--            claim_next_job() default p_job_types array so newly-enqueued
--            jobs of this type are picked up automatically.
-- Scope:     Additive. Two object changes (CHECK constraint + RPC body),
--            both metadata-only on Postgres.
-- Depends on: supabase/migrations/20260506000000_add_extract_deal_brief_job_type.sql
--             (adds the current claim_next_job() body + CHECK shape).
--
-- ⚠️  DEPLOY ORDER: scale the Fly worker to 0 BEFORE applying this migration
-- in any environment where the prod worker shares the database, then deploy
-- the new worker code, then scale back up. Otherwise the prod worker will
-- claim render_signed_pdf jobs and fail with "Unknown job type" (sub-second
-- failures, audit-log noise).

-- =====================================================
-- 1. jobs.job_type CHECK — add render_signed_pdf
-- =====================================================
alter table public.jobs drop constraint if exists jobs_job_type_check;
alter table public.jobs add constraint jobs_job_type_check check (
  job_type = any (array[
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
    'extract_deal_brief'::text,
    'render_signed_pdf'::text
  ])
);


-- =====================================================
-- 2. claim_next_job RPC — extend default array
-- =====================================================
-- extract_text and generate_contract remain off the default list (preserved
-- from prior migrations — they're claimed via explicit p_job_types). Only
-- render_signed_pdf is added to the default this round.
create or replace function public.claim_next_job(
  p_job_types text[] default array[
    'generate_proposal'::text,
    'parse_readme'::text,
    'collect_sources'::text,
    'extract_intel'::text,
    'apply_industry_pack'::text,
    'score_intel'::text,
    'await_human_review'::text,
    'write_memory'::text,
    'extract_deal_brief'::text,
    'render_signed_pdf'::text
  ]
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
  declare v_job_id uuid;
  begin
    if current_setting('request.jwt.claim.role', true) is distinct from 'service_role'
       and current_setting('role', true) is distinct from 'service_role' then
      raise exception 'Forbidden: only service_role may call claim_next_job()';
    end if;
    select id into v_job_id from jobs
    where status = 'queued' and job_type = any(p_job_types)
    order by created_at asc limit 1 for update skip locked;
    if v_job_id is not null then
      update jobs set status = 'running', claimed_at = now(), updated_at = now()
      where id = v_job_id;
    end if;
    return v_job_id;
  end;
$function$;
