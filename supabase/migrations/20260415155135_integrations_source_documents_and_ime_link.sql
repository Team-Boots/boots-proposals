-- ============================================================================
-- Migration: integrations_source_documents_and_ime_link
-- Purpose: Wire the integrations layer into the existing IME (client_intelligence)
--          and add a raw-payload staging table (source_documents).
--
-- Part 3 of the integrations sprint (branch: feat/integrations-schema).
-- Safe to run on production: tables being altered have zero rows in prod today.
--
-- Changes:
--   1. Create source_documents (raw provider payloads, embedded, org-scoped, RLS)
--   2. Extend client_intelligence with source linkage columns
--   3. Re-point source_attribution to support client_intelligence OR org_brain
--   4. HNSW index on source_documents.embedding
--   5. match_source_documents RPC (mirrors match_client_intelligence)
--   6. Drop duplicate HNSW index on client_intelligence.embedding
--   7. Create pgmq queue "ingestion_queue"
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. source_documents
--    Raw payloads pulled from providers. One row per external item.
--    Normalized text and embedding are materialized here so we can re-embed
--    without re-hitting provider rate limits when the embedding model changes.
-- ----------------------------------------------------------------------------
CREATE TABLE public.source_documents (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,

  source_id         uuid NOT NULL REFERENCES public.connected_sources(id) ON DELETE CASCADE,
  ingestion_job_id  uuid REFERENCES public.ingestion_jobs(id) ON DELETE SET NULL,

  -- Provider-side identity. Lets us UPSERT on re-sync instead of duplicating.
  external_id       text NOT NULL,
  document_type     text NOT NULL,
    -- Examples: 'hubspot.contact', 'hubspot.deal', 'google_drive.doc',
    --           'quickbooks.invoice', 'gmail.thread'

  -- Raw provider response (untransformed). Source of truth for re-embed/replay.
  raw_payload       jsonb NOT NULL,

  -- Normalized text used to generate the embedding.
  normalized_text   text,
  embedding         vector(1536),

  -- Optional link to the client this document relates to (if applicable).
  client_id         uuid REFERENCES public.clients(id) ON DELETE SET NULL,

  -- Provider-side timestamps for delta syncs.
  source_created_at timestamptz,
  source_updated_at timestamptz,

  -- Our timestamps.
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),

  -- De-dupe on re-sync.
  CONSTRAINT source_documents_unique_external
    UNIQUE (source_id, external_id)
);

COMMENT ON TABLE public.source_documents IS
  'Raw provider payloads per ingestion. One row per external item (HubSpot contact, Drive doc, etc.). Embedded for semantic search; normalized_text is the embedding source.';

COMMENT ON COLUMN public.source_documents.raw_payload IS
  'Untransformed provider response. Source of truth for re-embed and audit.';

COMMENT ON COLUMN public.source_documents.external_id IS
  'Provider-side primary key (e.g., HubSpot contact ID, Drive file ID). UPSERT key paired with source_id.';


-- ----------------------------------------------------------------------------
-- 2. Extend client_intelligence with source linkage
--    Lets enriched client profiles trace back to the raw data + connection
--    that informed them. UPSERT key on re-sync can use (org_id, external_id)
--    when source_id/external_id are populated.
-- ----------------------------------------------------------------------------
ALTER TABLE public.client_intelligence
  ADD COLUMN source_id          uuid REFERENCES public.connected_sources(id) ON DELETE SET NULL,
  ADD COLUMN external_id        text,
  ADD COLUMN source_document_id uuid REFERENCES public.source_documents(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.client_intelligence.source_id IS
  'If enrichment came from an integration, points to the connected source. NULL for manually-curated profiles.';

COMMENT ON COLUMN public.client_intelligence.external_id IS
  'Provider-side ID of the primary record informing this client profile (e.g., HubSpot company ID). Used for UPSERT on re-sync.';

COMMENT ON COLUMN public.client_intelligence.source_document_id IS
  'Pointer to the raw source_documents row that most recently informed this profile. Audit + re-process anchor.';

-- De-dupe by provider identity (when populated).
CREATE UNIQUE INDEX client_intelligence_source_external_unique
  ON public.client_intelligence (source_id, external_id)
  WHERE source_id IS NOT NULL AND external_id IS NOT NULL;


-- ----------------------------------------------------------------------------
-- 3. Re-point source_attribution to support client_intelligence OR org_brain
--    Safe: table is empty in prod (no rows today). If that changes before
--    running, back up first.
-- ----------------------------------------------------------------------------

-- Step 3a: Add the new target column (nullable).
ALTER TABLE public.source_attribution
  ADD COLUMN client_intelligence_id uuid
    REFERENCES public.client_intelligence(id) ON DELETE CASCADE;

-- Step 3b: Make org_brain_id nullable so either target can be set.
ALTER TABLE public.source_attribution
  ALTER COLUMN org_brain_id DROP NOT NULL;

-- Step 3c: Drop old unique constraint (it assumed org_brain_id NOT NULL).
ALTER TABLE public.source_attribution
  DROP CONSTRAINT source_attribution_unique;

-- Step 3d: New unique constraint covering both target columns.
--           NULLS NOT DISTINCT so rows that differ only by NULL target collide.
--           Requires Postgres 15+ (we're on 17).
CREATE UNIQUE INDEX source_attribution_unique
  ON public.source_attribution
    (proposal_id, client_intelligence_id, org_brain_id, agent_role, section_name)
  NULLS NOT DISTINCT;

-- Step 3e: Exactly one target per row. No orphans, no double-attributions.
ALTER TABLE public.source_attribution
  ADD CONSTRAINT source_attribution_one_target
    CHECK (
      (client_intelligence_id IS NOT NULL)::int
      + (org_brain_id IS NOT NULL)::int
      = 1
    );

-- Index for "what attributions point at this client_intelligence row?"
CREATE INDEX source_attribution_client_intelligence_id_idx
  ON public.source_attribution (client_intelligence_id)
  WHERE client_intelligence_id IS NOT NULL;

COMMENT ON COLUMN public.source_attribution.client_intelligence_id IS
  'Attribution target when the informing knowledge lives in client_intelligence (ingested provider data).';

COMMENT ON COLUMN public.source_attribution.org_brain_id IS
  'Attribution target when the informing knowledge lives in org_brain (manually-curated org identity).';


-- ----------------------------------------------------------------------------
-- 4. HNSW index on source_documents.embedding
--    Matches the cosine-distance pattern used on client_intelligence.
-- ----------------------------------------------------------------------------
CREATE INDEX source_documents_embedding_hnsw_cosine
  ON public.source_documents USING hnsw (embedding vector_cosine_ops);

-- Supporting b-tree indexes for common query patterns.
CREATE INDEX source_documents_org_id_idx             ON public.source_documents (org_id);
CREATE INDEX source_documents_source_id_idx          ON public.source_documents (source_id);
CREATE INDEX source_documents_document_type_idx      ON public.source_documents (org_id, document_type);
CREATE INDEX source_documents_client_id_idx          ON public.source_documents (client_id) WHERE client_id IS NOT NULL;
CREATE INDEX source_documents_source_updated_at_idx  ON public.source_documents (source_id, source_updated_at DESC);


-- ----------------------------------------------------------------------------
-- 5. match_source_documents RPC
--    Mirrors match_client_intelligence. SECURITY INVOKER so RLS applies.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.match_source_documents(
  query_embedding  vector(1536),
  match_count      int     DEFAULT 10,
  filter_org_id    uuid    DEFAULT NULL,
  filter_source_id uuid    DEFAULT NULL,
  min_similarity   float   DEFAULT 0.5
)
RETURNS TABLE (
  id              uuid,
  org_id          uuid,
  source_id       uuid,
  external_id     text,
  document_type   text,
  normalized_text text,
  similarity      float
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    sd.id,
    sd.org_id,
    sd.source_id,
    sd.external_id,
    sd.document_type,
    sd.normalized_text,
    (1 - (sd.embedding <=> query_embedding))::float AS similarity
  FROM public.source_documents sd
  WHERE sd.embedding IS NOT NULL
    AND (filter_org_id    IS NULL OR sd.org_id    = filter_org_id)
    AND (filter_source_id IS NULL OR sd.source_id = filter_source_id)
    AND (1 - (sd.embedding <=> query_embedding)) >= min_similarity
  ORDER BY sd.embedding <=> query_embedding
  LIMIT match_count;
$$;

COMMENT ON FUNCTION public.match_source_documents IS
  'Semantic search over source_documents using HNSW cosine distance. SECURITY INVOKER — RLS on source_documents filters to orgs the caller can see.';


-- ----------------------------------------------------------------------------
-- 6. Drop duplicate HNSW index on client_intelligence.embedding
--    Two identical indexes exist today. Keep the newer name, drop the old.
-- ----------------------------------------------------------------------------
DROP INDEX IF EXISTS public.idx_client_intelligence_embedding;


-- ----------------------------------------------------------------------------
-- 7. RLS on source_documents
--    Standard org_members pattern (matches connected_sources / ingestion_jobs).
-- ----------------------------------------------------------------------------
ALTER TABLE public.source_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY source_documents_select
  ON public.source_documents FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY source_documents_insert
  ON public.source_documents FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );

CREATE POLICY source_documents_update
  ON public.source_documents FOR UPDATE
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

CREATE POLICY source_documents_delete
  ON public.source_documents FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM public.org_members WHERE profile_id = (SELECT auth.uid())
    )
  );


-- ----------------------------------------------------------------------------
-- 8. updated_at trigger on source_documents
-- ----------------------------------------------------------------------------
CREATE TRIGGER source_documents_set_updated_at
  BEFORE UPDATE ON public.source_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- ----------------------------------------------------------------------------
-- 9. pgmq queue for ingestion work
--    ingestion_jobs (public table) stays as history/audit.
--    pgmq.ingestion_queue drives the worker.
-- ----------------------------------------------------------------------------
SELECT pgmq.create('ingestion_queue');


-- ============================================================================
-- End of migration
-- ============================================================================
