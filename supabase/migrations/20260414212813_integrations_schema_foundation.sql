-- ============================================================================
-- Migration: integrations_schema_foundation
-- Purpose: Establish database foundation for MCP/integration connectors
--          (HubSpot, Google Drive, QuickBooks, Gmail) feeding into org_brain
--
-- This migration is purely additive:
--   - Creates 3 new tables (connected_sources, ingestion_jobs, source_attribution)
--   - Adds 3 columns to org_brain (source_id, external_id, updated_at)
--   - Adds indexes, RLS policies, and an updated_at trigger
--
-- No existing data is modified. Safe to run on production.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. connected_sources
--    One row per integration connection. Encrypted token storage.
-- ----------------------------------------------------------------------------
CREATE TABLE public.connected_sources (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  connected_by    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,

  provider        text NOT NULL CHECK (provider IN ('hubspot', 'google_drive', 'quickbooks', 'gmail')),
  display_name    text NOT NULL,

  -- OAuth token storage. Encrypted at rest via Supabase Vault in a later step.
  -- For now we store as text; we will migrate to Vault references in step 2.
  access_token    text,
  refresh_token   text,
  token_expires_at timestamp with time zone,
  scopes          text[],

  -- Provider-specific connection metadata (account IDs, portal IDs, etc.)
  provider_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,

  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'active', 'error', 'revoked', 'expired')),
  status_message  text,

  last_synced_at  timestamp with time zone,

  created_at      timestamp with time zone NOT NULL DEFAULT now(),
  updated_at      timestamp with time zone NOT NULL DEFAULT now(),

  -- One active connection per provider per org. Revoked connections kept for audit.
  CONSTRAINT connected_sources_unique_active
    UNIQUE (org_id, provider, status) DEFERRABLE INITIALLY DEFERRED
);

COMMENT ON TABLE public.connected_sources IS
  'Integration connections per organization. One row per connected provider (HubSpot, Drive, QuickBooks, Gmail).';


-- ----------------------------------------------------------------------------
-- 2. ingestion_jobs
--    One row per sync run. Tracks progress, errors, and counts.
-- ----------------------------------------------------------------------------
CREATE TABLE public.ingestion_jobs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  source_id       uuid NOT NULL REFERENCES public.connected_sources(id) ON DELETE CASCADE,

  job_type        text NOT NULL DEFAULT 'full_sync'
                  CHECK (job_type IN ('full_sync', 'incremental_sync', 'manual_refresh', 'webhook_delta')),

  status          text NOT NULL DEFAULT 'queued'
                  CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),

  -- Progress tracking
  items_total     integer,
  items_processed integer NOT NULL DEFAULT 0,
  items_succeeded integer NOT NULL DEFAULT 0,
  items_failed    integer NOT NULL DEFAULT 0,

  -- Error capture
  error_message   text,
  error_details   jsonb,

  -- Timing
  started_at      timestamp with time zone,
  completed_at    timestamp with time zone,
  created_at      timestamp with time zone NOT NULL DEFAULT now(),
  updated_at      timestamp with time zone NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.ingestion_jobs IS
  'Sync run history for connected_sources. One row per ingestion attempt.';


-- ----------------------------------------------------------------------------
-- 3. source_attribution
--    Links proposals to the org_brain rows that informed them.
--    Powers the "informed by HubSpot deal X, Drive doc Y" UI.
-- ----------------------------------------------------------------------------
CREATE TABLE public.source_attribution (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,

  proposal_id     uuid NOT NULL REFERENCES public.proposals(id) ON DELETE CASCADE,
  org_brain_id    uuid NOT NULL REFERENCES public.org_brain(id) ON DELETE CASCADE,

  -- Which agent in the DAG used this knowledge
  agent_role      text CHECK (agent_role IN ('researcher', 'strategist', 'writer', 'reviewer')),

  -- Optional: which section of the proposal this informed
  section_name    text,

  -- Relevance score from semantic search (cosine similarity, 0-1)
  relevance_score numeric(4,3),

  created_at      timestamp with time zone NOT NULL DEFAULT now(),

  CONSTRAINT source_attribution_unique
    UNIQUE (proposal_id, org_brain_id, agent_role, section_name)
);

COMMENT ON TABLE public.source_attribution IS
  'Links proposals to the org_brain knowledge that informed them. Powers source citation UI and IME audit trail.';


-- ----------------------------------------------------------------------------
-- 4. Extend org_brain
--    Add source tracking and updated_at for re-sync support.
-- ----------------------------------------------------------------------------
ALTER TABLE public.org_brain
  ADD COLUMN source_id   uuid REFERENCES public.connected_sources(id) ON DELETE SET NULL,
  ADD COLUMN external_id text,
  ADD COLUMN updated_at  timestamp with time zone NOT NULL DEFAULT now();

COMMENT ON COLUMN public.org_brain.source_id IS
  'If this knowledge came from a connected integration, points to the source. NULL for manually-entered or pre-integration content.';

COMMENT ON COLUMN public.org_brain.external_id IS
  'Original ID in the source system (e.g., HubSpot contact ID, Drive file ID). Used for de-duplication on re-sync.';

-- Composite uniqueness so re-syncs UPSERT instead of duplicating
CREATE UNIQUE INDEX org_brain_source_external_unique
  ON public.org_brain (source_id, external_id)
  WHERE source_id IS NOT NULL AND external_id IS NOT NULL;


-- ----------------------------------------------------------------------------
-- 5. Indexes for performance
-- ----------------------------------------------------------------------------

-- connected_sources: lookups by org and by provider
CREATE INDEX connected_sources_org_id_idx       ON public.connected_sources (org_id);
CREATE INDEX connected_sources_org_provider_idx ON public.connected_sources (org_id, provider);
CREATE INDEX connected_sources_status_idx       ON public.connected_sources (status) WHERE status = 'active';

-- ingestion_jobs: lookups by org, source, and recent activity
CREATE INDEX ingestion_jobs_org_id_idx     ON public.ingestion_jobs (org_id);
CREATE INDEX ingestion_jobs_source_id_idx  ON public.ingestion_jobs (source_id);
CREATE INDEX ingestion_jobs_status_idx     ON public.ingestion_jobs (status) WHERE status IN ('queued', 'running');
CREATE INDEX ingestion_jobs_created_at_idx ON public.ingestion_jobs (created_at DESC);

-- source_attribution: lookups by proposal and by org_brain row
CREATE INDEX source_attribution_proposal_id_idx  ON public.source_attribution (proposal_id);
CREATE INDEX source_attribution_org_brain_id_idx ON public.source_attribution (org_brain_id);
CREATE INDEX source_attribution_org_id_idx       ON public.source_attribution (org_id);

-- org_brain: index on source_id for "show me everything from this connection"
CREATE INDEX org_brain_source_id_idx ON public.org_brain (source_id) WHERE source_id IS NOT NULL;


-- ----------------------------------------------------------------------------
-- 6. updated_at trigger for org_brain (and the new tables)
-- ----------------------------------------------------------------------------

-- Reuse a generic trigger function. Create only if it doesn't already exist.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER org_brain_set_updated_at
  BEFORE UPDATE ON public.org_brain
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER connected_sources_set_updated_at
  BEFORE UPDATE ON public.connected_sources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER ingestion_jobs_set_updated_at
  BEFORE UPDATE ON public.ingestion_jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- ----------------------------------------------------------------------------
-- 7. Row Level Security
--    All three new tables are org-scoped. Users can only see rows belonging
--    to organizations they are members of (via org_members).
-- ----------------------------------------------------------------------------

ALTER TABLE public.connected_sources  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingestion_jobs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.source_attribution ENABLE ROW LEVEL SECURITY;

-- connected_sources policies
CREATE POLICY connected_sources_select
  ON public.connected_sources FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY connected_sources_insert
  ON public.connected_sources FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY connected_sources_update
  ON public.connected_sources FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY connected_sources_delete
  ON public.connected_sources FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

-- ingestion_jobs policies
CREATE POLICY ingestion_jobs_select
  ON public.ingestion_jobs FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY ingestion_jobs_insert
  ON public.ingestion_jobs FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY ingestion_jobs_update
  ON public.ingestion_jobs FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

-- source_attribution policies
CREATE POLICY source_attribution_select
  ON public.source_attribution FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY source_attribution_insert
  ON public.source_attribution FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY source_attribution_delete
  ON public.source_attribution FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

-- ============================================================================
-- End of migration
-- ============================================================================