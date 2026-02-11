-- Migration 007: Jobs table, system settings, and kill switches
-- Supports the Docker worker pattern: Vercel creates jobs, worker processes them

-- ─── Jobs table ─────────────────────────────────────────────────────────────

CREATE TABLE jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_type text NOT NULL CHECK (job_type IN ('generate_proposal', 'parse_readme')),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
  payload jsonb NOT NULL,
  result jsonb,
  error text,
  estimated_tokens integer,
  actual_tokens integer,
  estimated_cost_cents integer,
  actual_cost_cents integer,
  claimed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Auto-update updated_at
CREATE TRIGGER set_jobs_updated_at
  BEFORE UPDATE ON jobs
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Index for worker polling (claim oldest queued job)
CREATE INDEX idx_jobs_status_created ON jobs (status, created_at ASC) WHERE status = 'queued';

-- Index for org-scoped queries
CREATE INDEX idx_jobs_org_id ON jobs (org_id);

-- ─── System settings table ──────────────────────────────────────────────────

CREATE TABLE system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Insert default kill switch (disabled)
INSERT INTO system_settings (key, value) VALUES ('ai_kill_switch', '{"enabled": false}');

-- ─── Add ai_enabled to organizations ────────────────────────────────────────

ALTER TABLE organizations ADD COLUMN IF NOT EXISTS ai_enabled boolean NOT NULL DEFAULT true;

-- ─── RLS: jobs ──────────────────────────────────────────────────────────────

ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;

-- Authenticated users can INSERT jobs for their active org
CREATE POLICY jobs_insert ON jobs
  FOR INSERT TO authenticated
  WITH CHECK (org_id = active_org_id());

-- Authenticated users can SELECT their org's jobs
CREATE POLICY jobs_select ON jobs
  FOR SELECT TO authenticated
  USING (org_id = active_org_id());

-- Authenticated users can cancel their org's jobs (update status to cancelled)
CREATE POLICY jobs_cancel ON jobs
  FOR UPDATE TO authenticated
  USING (org_id = active_org_id())
  WITH CHECK (status = 'cancelled');

-- ─── RLS: system_settings ───────────────────────────────────────────────────

ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can read system settings
CREATE POLICY system_settings_select ON system_settings
  FOR SELECT TO authenticated
  USING (true);

-- No INSERT/UPDATE/DELETE for non-service-role (service role bypasses RLS)

-- ─── claim_next_job() RPC ───────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION claim_next_job(p_job_types text[] DEFAULT ARRAY['generate_proposal', 'parse_readme'])
RETURNS uuid AS $$
DECLARE v_job_id uuid;
BEGIN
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
$$ LANGUAGE plpgsql SECURITY DEFINER;
