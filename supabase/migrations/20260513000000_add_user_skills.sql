-- Migration: 20260513000000_add_user_skills
-- Purpose:   Adds the user_skills table — named, replayable shortcuts that
--            launch one of the 4 proposal-creation paths (chat / notes /
--            upload / template) with a seed prompt and optional context
--            pre-loaded. Surfaced as quick-launch chips on /proposals/new.
-- Scope:     Additive. New table, full CRUD policies, no backfill.
-- Pattern:   Mirrors the clients/templates RLS shape — org-shared (any
--            member can read/create/edit/delete). created_by is recorded
--            for attribution but not gated on, matching how templates work.
-- Depends on: public.organizations, public.profiles, public.has_role,
--             public.active_org_id, public.set_updated_at.

-- =====================================================
-- 1. Table — user_skills
-- =====================================================
CREATE TABLE public.user_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  -- created_by may go null if the original author leaves the org —
  -- the skill remains usable; we just lose attribution.
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  emoji text,
  -- target enum: hard constraint that a skill maps to a real portal capability.
  -- prevents wishful-thinking skills that the system can't honor.
  target text NOT NULL CHECK (target IN ('chat', 'notes', 'upload', 'template')),
  seed_prompt text,
  project_type text,
  context_hints jsonb,
  industry text,
  is_pinned boolean NOT NULL DEFAULT false,
  usage_count integer NOT NULL DEFAULT 0,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.user_skills IS
  'Per-org reusable shortcuts launching one of the 4 proposal-creation paths with seeded context. Created by any org member; visible to all org members.';

COMMENT ON COLUMN public.user_skills.target IS
  'Hard enum: chat | notes | upload | template. The 4 supported portal capabilities. Constrained at DB level so a future buggy API can''t introduce orphan targets.';

COMMENT ON COLUMN public.user_skills.context_hints IS
  'Optional jsonb subset of ProposalContextAnswers (problemStatement, deliverables, timeline, investmentRange). Read on launch and dropped into sessionStorage as boots_proposal_context.';

-- =====================================================
-- 2. Indexes
-- =====================================================
-- Primary read path: list pinned + recent skills for the org's launcher.
CREATE INDEX user_skills_org_pinned_recent_idx
  ON public.user_skills (org_id, is_pinned DESC, last_used_at DESC NULLS LAST);

-- Tier-limit count path (checkLimit reads count by org_id).
CREATE INDEX user_skills_org_id_idx
  ON public.user_skills (org_id);

-- =====================================================
-- 3. updated_at auto-touch trigger
-- =====================================================
CREATE TRIGGER user_skills_set_updated_at
  BEFORE UPDATE ON public.user_skills
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================
-- 4. Row Level Security
-- =====================================================
ALTER TABLE public.user_skills ENABLE ROW LEVEL SECURITY;

-- SELECT: any member of the org can see all skills.
CREATE POLICY "user_skills_select"
  ON public.user_skills
  FOR SELECT
  TO public
  USING (org_id = active_org_id());

-- INSERT: any non-viewer can create a skill in their active org.
CREATE POLICY "user_skills_insert"
  ON public.user_skills
  FOR INSERT
  TO public
  WITH CHECK ((org_id = active_org_id()) AND has_role('member'::text));

-- UPDATE: any non-viewer can update org skills (matches templates/clients).
CREATE POLICY "user_skills_update"
  ON public.user_skills
  FOR UPDATE
  TO public
  USING ((org_id = active_org_id()) AND has_role('member'::text));

-- DELETE: any non-viewer can delete org skills (matches templates/clients).
CREATE POLICY "user_skills_delete"
  ON public.user_skills
  FOR DELETE
  TO public
  USING ((org_id = active_org_id()) AND has_role('member'::text));
