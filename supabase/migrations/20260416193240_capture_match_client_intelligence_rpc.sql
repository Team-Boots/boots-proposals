-- ============================================================================
-- Capture: match_client_intelligence RPC (audit-trail migration)
--
-- This RPC was originally applied to production via the Supabase dashboard
-- and never lived in a migration file. Sprint PRD Flagged Item #1 calls for
-- closing that audit gap. The body below was pulled live from prod via:
--
--   SELECT pg_get_functiondef(oid) FROM pg_proc
--   WHERE proname = 'match_client_intelligence';
--
-- Re-applying this migration to prod is a no-op (CREATE OR REPLACE with the
-- same signature + body). It exists so future schema diffs are honest about
-- which functions live in the database.
--
-- Caller: boots-brain/memory/client_intel.py:search_similar_clients
--   db.rpc("match_client_intelligence", {
--     query_embedding, match_threshold, match_count, filter_org_id
--   })
-- ============================================================================

CREATE OR REPLACE FUNCTION public.match_client_intelligence(
  query_embedding   vector,
  match_threshold   double precision DEFAULT 0.5,
  match_count       integer          DEFAULT 5,
  filter_org_id     uuid             DEFAULT NULL::uuid
)
RETURNS TABLE (
  id              uuid,
  org_id          uuid,
  client_name     text,
  psychographics  jsonb,
  deal_history    jsonb,
  similarity      double precision
)
LANGUAGE plpgsql
STABLE
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    ci.id,
    ci.org_id,
    ci.client_name,
    ci.psychographics,
    ci.deal_history,
    1 - (ci.embedding <=> query_embedding) AS similarity
  FROM client_intelligence ci
  WHERE
    ci.embedding IS NOT NULL
    AND 1 - (ci.embedding <=> query_embedding) > match_threshold
    AND (filter_org_id IS NULL OR ci.org_id = filter_org_id)
  ORDER BY ci.embedding <=> query_embedding
  LIMIT match_count;
END;
$function$;

COMMENT ON FUNCTION public.match_client_intelligence IS
  'Semantic search over client_intelligence using cosine distance. Originally applied via Supabase dashboard; captured here as audit trail. Mirrors match_source_documents but uses match_threshold (not min_similarity) and returns client-shaped columns.';

-- Defense-in-depth: only authenticated users and service_role may invoke.
-- RLS on client_intelligence already scopes rows, but anon should not be
-- able to trigger a semantic search at all.
REVOKE ALL ON FUNCTION public.match_client_intelligence(vector, double precision, integer, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.match_client_intelligence(vector, double precision, integer, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.match_client_intelligence(vector, double precision, integer, uuid) TO authenticated, service_role;
