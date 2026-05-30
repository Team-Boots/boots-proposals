-- Migration: 20260507000000_add_job_events
-- Purpose:   Upload Docs PR 4 — adds the job_events table that worker handlers
--            INSERT into to emit live progress narration. Web subscribes via
--            Supabase Realtime + a 3s poll fallback (lib/jobs/useJobEvents.ts).
-- Scope:     Additive. Only extract_deal_brief emits in this PR; future
--            handlers can use the same channel by calling
--            worker/src/lib/emit-progress.ts.
-- Depends on: public.jobs, public.organizations, active_org_id() helper.

-- =====================================================
-- 1. job_events — append-only worker progress events
-- =====================================================
CREATE TABLE IF NOT EXISTS public.job_events (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id      UUID        NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  org_id      UUID        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent       TEXT        NOT NULL,
  message     TEXT        NOT NULL,
  evidence    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.job_events IS
  'Append-only worker progress events. Web subscribes via Supabase Realtime to render live agent narration. org_id is denormalized so RLS-as-Realtime-filter stays index-friendly. service_role-only INSERT (no policy); SELECT scoped to org members.';

CREATE INDEX job_events_job_id_created_at_idx ON public.job_events(job_id, created_at);
CREATE INDEX job_events_org_id_idx            ON public.job_events(org_id);

ALTER TABLE public.job_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "job_events_select_org_member"
  ON public.job_events
  FOR SELECT TO public
  USING (org_id = active_org_id());

-- No INSERT/UPDATE/DELETE policies. service_role bypasses RLS so the worker
-- emits unhindered; everyone else is blocked by default. Mirrors the
-- client_memory pattern (see migration 20260502000000 §4).

-- =====================================================
-- 2. Realtime broadcast — REPLICA IDENTITY FULL + publication add
-- =====================================================
ALTER TABLE public.job_events REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.job_events';
  ELSE
    RAISE NOTICE 'supabase_realtime publication not found; skipping. Add public.job_events via Supabase dashboard if Realtime delivery is required in this environment.';
  END IF;
END $$;
