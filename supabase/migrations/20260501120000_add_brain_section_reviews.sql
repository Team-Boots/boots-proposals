-- Migration: add_brain_section_reviews
-- Purpose:   Server-side persistence of "section reviewed" state for the /brain trust surface.
--            When a user reviews/edits/adds in a section, that section flips from "Needs review"
--            to "Ready" and the flip should persist across devices and sessions (not localStorage).
-- Scope:     Additive (new table only). No backfill needed — existing sections start unreviewed
--            and flip on the first user interaction post-deploy.
-- Depends on: public.organizations, auth.users, active_org_id() helper

CREATE TABLE IF NOT EXISTS public.org_brain_section_reviews (
  org_id        UUID        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  content_type  TEXT        NOT NULL,
  reviewed_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_by   UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  PRIMARY KEY (org_id, content_type)
);

COMMENT ON TABLE public.org_brain_section_reviews IS
  'Per-org, per-content-type "user has reviewed this brain section" state. Drives Ready vs Needs review pill on /brain.';
COMMENT ON COLUMN public.org_brain_section_reviews.content_type IS
  'One of the BRAIN_CONTENT_TYPES (service, pricing, voice, case_study, proposal_pattern, company_profile).';

ALTER TABLE public.org_brain_section_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org_brain_section_reviews_org_isolation"
  ON public.org_brain_section_reviews
  FOR ALL TO public
  USING (org_id = active_org_id())
  WITH CHECK (org_id = active_org_id());
