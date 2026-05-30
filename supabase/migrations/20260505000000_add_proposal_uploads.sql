-- Migration: 20260505000000_add_proposal_uploads
-- Purpose:   Upload Docs flow PR 1 (feat/upload-docs-shell). Adds the
--            proposal_uploads table that records each file dropped on
--            /proposals/new/upload before extraction has identified a
--            client. Files live in the existing client-assets Supabase
--            Storage bucket at path {org_id}/proposals/{upload_session_id}/{filename}
--            (org_id MUST be the first folder segment to satisfy the
--            bucket RLS policy from migration 20260428000001).
-- Scope:     Additive. proposal_id is nullable here; PR 3 wires it after
--            the user approves a Deal Brief and a real proposals row is
--            created. Sources/findings rows live in client_intel_sources/
--            findings; this table is metadata-only.
-- Depends on: public.organizations, public.proposals, auth.users,
--             active_org_id() helper, has_role() helper.

CREATE TABLE IF NOT EXISTS public.proposal_uploads (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              UUID        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  proposal_id         UUID                 REFERENCES public.proposals(id)     ON DELETE SET NULL,
  upload_session_id   UUID        NOT NULL,
  storage_key         TEXT        NOT NULL,
  filename            TEXT        NOT NULL,
  mime_type           TEXT        NOT NULL,
  byte_size           BIGINT      NOT NULL,
  created_by          UUID        NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT proposal_uploads_byte_size_positive CHECK (byte_size > 0),
  CONSTRAINT proposal_uploads_byte_size_max      CHECK (byte_size <= 26214400) -- 25 MB
);

COMMENT ON TABLE public.proposal_uploads IS
  'File metadata for documents dropped on /proposals/new/upload. storage_key is the bucket-relative path inside client-assets and MUST start with {org_id}/ to satisfy bucket RLS.';
COMMENT ON COLUMN public.proposal_uploads.storage_key IS
  'Bucket-relative path inside client-assets. Format: {org_id}/proposals/{upload_session_id}/{filename}. Never store the bucket name or scheme.';
COMMENT ON COLUMN public.proposal_uploads.upload_session_id IS
  'Client-generated UUID grouping all files dropped in a single upload action so the worker can extract a Deal Brief from them together.';

CREATE INDEX proposal_uploads_org_session_idx  ON public.proposal_uploads(org_id, upload_session_id);
CREATE INDEX proposal_uploads_org_proposal_idx ON public.proposal_uploads(org_id, proposal_id) WHERE proposal_id IS NOT NULL;

ALTER TABLE public.proposal_uploads ENABLE ROW LEVEL SECURITY;

-- SELECT: any org member can read (mirrors clients_select).
CREATE POLICY "proposal_uploads_select" ON public.proposal_uploads
  FOR SELECT TO public
  USING (org_id = active_org_id());

-- INSERT/UPDATE/DELETE: require member role to block viewer-tier users
-- from uploading or mutating (mirrors clients_insert/update/delete).
CREATE POLICY "proposal_uploads_insert" ON public.proposal_uploads
  FOR INSERT TO public
  WITH CHECK ((org_id = active_org_id()) AND has_role('member'::text));

CREATE POLICY "proposal_uploads_update" ON public.proposal_uploads
  FOR UPDATE TO public
  USING ((org_id = active_org_id()) AND has_role('member'::text));

CREATE POLICY "proposal_uploads_delete" ON public.proposal_uploads
  FOR DELETE TO public
  USING ((org_id = active_org_id()) AND has_role('member'::text));
