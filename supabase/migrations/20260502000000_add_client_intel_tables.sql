-- Migration: 20260502000000_add_client_intel_tables
-- Purpose:   Spine-2 — adds the 4 client-intel pipeline tables (client_intel_runs,
--            client_intel_sources, client_intel_findings, client_memory) plus the
--            jobs.job_type CHECK and claim_next_job RPC updates required to dispatch
--            the 6 new worker handlers. agent_runs is unchanged (frozen as
--            proposal-only per the 2026-05-02 reframe).
-- Scope:     Additive. No backfill: existing prospect_intelligence and
--            client_intelligence rows continue to serve as fallbacks in
--            ClientIntelSection until the new pipeline writes to client_memory.
-- Depends on: public.organizations, public.clients, public.proposals,
--             auth.users, active_org_id() helper, has_role() helper

-- =====================================================
-- 1. client_intel_runs — tracks each intel-gathering run
-- =====================================================
CREATE TABLE IF NOT EXISTS public.client_intel_runs (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              UUID        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id           UUID        REFERENCES public.clients(id) ON DELETE CASCADE,
  proposal_id         UUID        REFERENCES public.proposals(id) ON DELETE SET NULL,
  status              TEXT        NOT NULL DEFAULT 'pending',
  source_mode         TEXT        NOT NULL,
  confidence          NUMERIC     NOT NULL DEFAULT 0,
  requires_approval   BOOLEAN     NOT NULL DEFAULT TRUE,
  approved_at         TIMESTAMPTZ,
  approved_by         UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT client_intel_runs_status_check CHECK (status = ANY (ARRAY[
    'pending'::text,
    'collecting'::text,
    'extracting'::text,
    'applying_pack'::text,
    'scoring'::text,
    'awaiting_review'::text,
    'writing_memory'::text,
    'complete'::text,
    'failed'::text
  ]))
);

COMMENT ON TABLE public.client_intel_runs IS
  'Tracks each client-intel pipeline run: collect → extract → apply industry pack → score → HITL → write memory.';

CREATE INDEX client_intel_runs_org_client_idx ON public.client_intel_runs(org_id, client_id);
CREATE INDEX client_intel_runs_status_idx    ON public.client_intel_runs(status);

ALTER TABLE public.client_intel_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "client_intel_runs_org_isolation"
  ON public.client_intel_runs
  FOR ALL TO public
  USING (org_id = active_org_id())
  WITH CHECK (org_id = active_org_id());


-- =====================================================
-- 2. client_intel_sources — raw sources fed into a run
-- =====================================================
CREATE TABLE IF NOT EXISTS public.client_intel_sources (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  intel_run_id  UUID        NOT NULL REFERENCES public.client_intel_runs(id) ON DELETE CASCADE,
  source_type   TEXT        NOT NULL,
  source_url    TEXT,
  source_title  TEXT,
  raw_text      TEXT,
  trust_level   TEXT        NOT NULL DEFAULT 'medium',
  fetched_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT client_intel_sources_source_type_check CHECK (source_type = ANY (ARRAY[
    'meeting_notes'::text,
    'uploaded_doc'::text,
    'website'::text,
    'linkedin'::text,
    'google_business'::text,
    'crm'::text,
    'manual_entry'::text,
    'past_proposal'::text,
    'prospect_research'::text
  ])),
  CONSTRAINT client_intel_sources_trust_level_check CHECK (trust_level = ANY (ARRAY[
    'high'::text, 'medium'::text, 'low'::text
  ]))
);

COMMENT ON TABLE public.client_intel_sources IS
  'Raw input sources for a client_intel_run (meeting notes, uploads, web pages, prospect_intelligence ingests).';

CREATE INDEX client_intel_sources_run_idx ON public.client_intel_sources(intel_run_id);

ALTER TABLE public.client_intel_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "client_intel_sources_org_isolation"
  ON public.client_intel_sources
  FOR ALL TO public
  USING (intel_run_id IN (SELECT id FROM public.client_intel_runs WHERE org_id = active_org_id()))
  WITH CHECK (intel_run_id IN (SELECT id FROM public.client_intel_runs WHERE org_id = active_org_id()));


-- =====================================================
-- 3. client_intel_findings — extracted findings (HITL gate)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.client_intel_findings (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  intel_run_id  UUID        NOT NULL REFERENCES public.client_intel_runs(id) ON DELETE CASCADE,
  category      TEXT        NOT NULL,
  finding       TEXT        NOT NULL,
  evidence      TEXT,
  confidence    NUMERIC     NOT NULL DEFAULT 0,
  is_inferred   BOOLEAN     NOT NULL DEFAULT FALSE,
  approved_at   TIMESTAMPTZ,
  approved_by   UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  rejected_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT client_intel_findings_category_check CHECK (category = ANY (ARRAY[
    'company_profile'::text,
    'pain_signal'::text,
    'voice'::text,
    'buying_context'::text,
    'opportunity_fit'::text,
    'risk'::text,
    'missing_info'::text
  ]))
);

COMMENT ON TABLE public.client_intel_findings IS
  'LLM-extracted findings before HITL approval. Approved findings flow to client_memory.';

CREATE INDEX client_intel_findings_run_idx ON public.client_intel_findings(intel_run_id);

ALTER TABLE public.client_intel_findings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "client_intel_findings_org_isolation"
  ON public.client_intel_findings
  FOR ALL TO public
  USING (intel_run_id IN (SELECT id FROM public.client_intel_runs WHERE org_id = active_org_id()))
  WITH CHECK (intel_run_id IN (SELECT id FROM public.client_intel_runs WHERE org_id = active_org_id()));


-- =====================================================
-- 4. client_memory — approved persistent memory
-- =====================================================
CREATE TABLE IF NOT EXISTS public.client_memory (
  id                       UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                   UUID        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id                UUID        NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  memory_type              TEXT        NOT NULL,
  label                    TEXT        NOT NULL,
  value                    JSONB       NOT NULL,
  source_intel_finding_id  UUID        REFERENCES public.client_intel_findings(id) ON DELETE SET NULL,
  approved_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_by              UUID        NOT NULL REFERENCES auth.users(id),
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.client_memory IS
  'Approved truth layer. Only HITL-approved findings land here. ClientIntelSection reads from this table.';

CREATE INDEX client_memory_org_client_idx     ON public.client_memory(org_id, client_id);
CREATE INDEX client_memory_finding_source_idx ON public.client_memory(source_intel_finding_id);

ALTER TABLE public.client_memory ENABLE ROW LEVEL SECURITY;

-- SELECT/UPDATE/DELETE allowed for org members; INSERT only via service_role
-- (no INSERT policy — RLS blocks all non-service-role writes).
CREATE POLICY "client_memory_select"
  ON public.client_memory FOR SELECT TO public
  USING (org_id = active_org_id());

CREATE POLICY "client_memory_update"
  ON public.client_memory FOR UPDATE TO public
  USING (org_id = active_org_id())
  WITH CHECK (org_id = active_org_id());

CREATE POLICY "client_memory_delete"
  ON public.client_memory FOR DELETE TO public
  USING ((org_id = active_org_id()) AND has_role('member'));


-- =====================================================
-- 5. jobs.job_type CHECK — add 6 new client-intel job types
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
    'write_memory'::text
  ])
);


-- =====================================================
-- 6. claim_next_job RPC — extend default array with 6 new types
-- =====================================================
-- Note: extract_text and generate_contract are NOT in the existing default
-- (preexisting condition; preserved as-is). Spine-2 only adds the 6 new types.
CREATE OR REPLACE FUNCTION public.claim_next_job(
  p_job_types text[] DEFAULT ARRAY[
    'generate_proposal'::text,
    'parse_readme'::text,
    'collect_sources'::text,
    'extract_intel'::text,
    'apply_industry_pack'::text,
    'score_intel'::text,
    'await_human_review'::text,
    'write_memory'::text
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
