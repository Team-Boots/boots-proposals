-- Migration: 20260509000000_add_rfp_requirements_and_signing
-- Purpose:   PR A of the proposal-to-signature data layer.
--            (1) Adds rfp_requirements table backing /proposals/[id]/compliance.
--            (2) Adds is_rfp / signed_at / signature_path columns to proposals
--                so PR 4's buyer SignBlock can persist signatures and PR 5's
--                sidebar card can be gated on real data.
-- Scope:     Additive only. is_rfp defaults false so no existing rows are
--            affected. No backfill required.
-- Depends on: public.proposals, public.organizations, has_role(), active_org_id().

-- =====================================================
-- 1. rfp_requirements — line-item RFP compliance rows
-- =====================================================
CREATE TABLE public.rfp_requirements (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id      uuid NOT NULL REFERENCES public.proposals(id) ON DELETE CASCADE,
  org_id           uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code             text NOT NULL,
  category         text NOT NULL CHECK (category IN ('Mandatory','Technical','Pricing','Operational')),
  requirement      text NOT NULL,
  evidence         text,
  mapped_section   text,
  status           text NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('met','gap','verify','pending','na')),
  brain_confidence numeric CHECK (brain_confidence IS NULL OR (brain_confidence >= 0 AND brain_confidence <= 100)),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.rfp_requirements IS
  'Line-item RFP requirements extracted by Boots Brain. One row per requirement on the compliance matrix at /proposals/[id]/compliance. Cascades from proposals so deleting a proposal cleans up its requirements.';

CREATE INDEX rfp_requirements_proposal_idx
  ON public.rfp_requirements (proposal_id);

CREATE INDEX rfp_requirements_org_proposal_idx
  ON public.rfp_requirements (org_id, proposal_id);

ALTER TABLE public.rfp_requirements ENABLE ROW LEVEL SECURITY;

-- Members of the owning org can read.
CREATE POLICY rfp_req_org_select ON public.rfp_requirements
  FOR SELECT USING (org_id = active_org_id());

-- Owners/admins/members can insert/update/delete; viewers cannot.
-- Passing 'member' to has_role() accepts owner+admin+member via the
-- role hierarchy in 20260207141954_create_proposals_table.sql (single-arg).
CREATE POLICY rfp_req_org_modify ON public.rfp_requirements
  FOR ALL
  USING (org_id = active_org_id() AND has_role('member'::text))
  WITH CHECK (org_id = active_org_id() AND has_role('member'::text));

-- =====================================================
-- 2. proposals — is_rfp / signed_at / signature_path
-- =====================================================
ALTER TABLE public.proposals
  ADD COLUMN is_rfp         boolean NOT NULL DEFAULT false,
  ADD COLUMN signed_at      timestamptz,
  ADD COLUMN signature_path text;

COMMENT ON COLUMN public.proposals.is_rfp IS
  'TRUE when this proposal is responding to an RFP. Gates the Compliance Matrix sidebar card on /proposals/[id] and the existence of rfp_requirements rows. Defaults false; flipped manually for now (editor UI will set it in a later PR).';

COMMENT ON COLUMN public.proposals.signed_at IS
  'Server timestamp of buyer signature confirmation via POST /api/public/proposals/[slug]/sign. NULL when unsigned. Once set, the public sign endpoint refuses overwrite (409) so the canonical signature is never replaced.';

COMMENT ON COLUMN public.proposals.signature_path IS
  'Storage path within the client-assets bucket where the buyer signature PNG lives, formatted {org_id}/proposals/{proposal_id}/signatures/{uuid}.png. Paired with signed_at.';
