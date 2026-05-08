-- Migration: 20260513120000_add_user_skills_intelligence
-- Purpose:   v2 of skills — turns a Skill from "name + seed sentence + path"
--            into a knowledge bundle the AI consumes at invocation time.
--            Adds instructions (markdown body), template_skeleton (markdown
--            with [placeholders]), voice_notes (tone/pricing), and optional
--            scope (industry + service) so a skill can be auto-suggested
--            when its scope matches the active conversation.
-- Scope:     Additive only. All columns nullable. No backfill needed.
-- Depends on: 20260513000000_add_user_skills.sql, public.services.

ALTER TABLE public.user_skills
  -- Markdown body, like Damara's "Proposal Writer" skill: overview,
  -- use cases, "How to use", example prompts. Prepended to the AI
  -- system prompt when this skill is active.
  ADD COLUMN instructions text,

  -- Markdown structure with [placeholders] the AI fills in (her
  -- "Sales/Service Proposal" / "Investment" skeletons). Used both:
  --   1. Parsed into sections_config when skill targets template builder.
  --   2. Passed to the brain pipeline as a structural hint when generating.
  ADD COLUMN template_skeleton text,

  -- Tone, pricing patterns, payment-term style, inclusion/exclusion
  -- conventions. Folded into draft-section + chat system prompts so
  -- inline edits respect the skill's voice.
  ADD COLUMN voice_notes text,

  -- Optional scope. When set, this skill becomes a candidate auto-suggestion
  -- whenever the active conversation matches the industry / service. Empty
  -- means the skill is general-purpose.
  ADD COLUMN scope_industry text,
  ADD COLUMN scope_service_id uuid REFERENCES public.services(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.user_skills.instructions IS
  'Markdown system-prompt fragment prepended when this skill is active. Mirrors the structure of a Claude skill body: overview, use cases, how-to-use, example prompts. Capped client-side at ~12k chars to stay prompt-cache friendly.';

COMMENT ON COLUMN public.user_skills.template_skeleton IS
  'Markdown skeleton with [placeholders]. When the skill targets template builder, parsed into sections_config. When the skill is active during proposal generation, passed to the brain pipeline as a structural hint.';

COMMENT ON COLUMN public.user_skills.voice_notes IS
  'Tone / pricing-pattern / inclusion conventions. Concatenated into the system prompt for chat, generate-proposal, and draft-section so AI output matches the skill''s voice.';

CREATE INDEX user_skills_org_scope_industry_idx
  ON public.user_skills (org_id, scope_industry)
  WHERE scope_industry IS NOT NULL;

CREATE INDEX user_skills_org_scope_service_idx
  ON public.user_skills (org_id, scope_service_id)
  WHERE scope_service_id IS NOT NULL;
