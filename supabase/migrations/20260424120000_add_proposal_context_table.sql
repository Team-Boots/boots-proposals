-- Migration: add_proposal_context_table
-- Purpose: Store chat context answers collected by Boots AI wizard, used to pre-populate proposal sections
-- Scope:   Additive (new table only)
-- Depends on: public.proposals, public.organizations

CREATE TABLE IF NOT EXISTS public.proposal_context (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id UUID        NOT NULL REFERENCES public.proposals(id) ON DELETE CASCADE,
  org_id      UUID        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  answers     JSONB       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ DEFAULT now(),
  updated_at  TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.proposal_context IS 'Chat context answers collected during Boots AI wizard, used to pre-populate proposal editor sections.';
COMMENT ON COLUMN public.proposal_context.answers IS 'ProposalContextAnswers: projectName, problemStatement, deliverables, timeline, investmentRange, technologies';

ALTER TABLE public.proposal_context ENABLE ROW LEVEL SECURITY;

CREATE POLICY "proposal_context_org_isolation"
  ON public.proposal_context
  FOR ALL TO public
  USING (org_id = active_org_id());
