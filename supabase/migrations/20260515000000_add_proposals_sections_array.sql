-- Phase 3 of the mighty-valley pipeline+editor redesign: escape the
-- 9-hardcoded-JSONB-column section model.
--
-- Today, proposal section bodies live in 9 dedicated columns on
-- public.proposals (executive_summary, problem_section, features,
-- architecture, tech_stack, timeline, pricing, about_section, next_steps,
-- plus the optional comparison column). Adding a new section type — even
-- something as obvious as a "Case Studies" block — requires touching five
-- layers: migration, TypeScript types, editor form JSX, renderer JSX, and
-- the sectionMap key-to-tab translator. This is the "brutal wizard" the
-- redesign is solving.
--
-- The escape path is a single ordered JSONB array column. Each element is
-- { id: uuid, type: SectionType, label: string, data: <typed per type> }.
-- A new section type costs one entry in lib/sections/registry.ts and
-- nothing else.
--
-- This migration is the additive-only first step:
--   * adds the column nullable, with no default
--   * NO data is moved (backfill comes in a later phase)
--   * NO read path changes (legacy columns are still authoritative)
--   * dual-write begins in the same PR's TypeScript so new saves populate
--     both old columns AND the new array
--
-- Rollback is `ALTER TABLE public.proposals DROP COLUMN IF EXISTS sections;`
-- and is safe at any time during Phase 3 because no application code reads
-- from this column yet.

ALTER TABLE public.proposals
  ADD COLUMN IF NOT EXISTS sections jsonb;

COMMENT ON COLUMN public.proposals.sections IS
  'Ordered array of { id, type, label, data } describing the proposal''s '
  'sections. Phase 3 of the section-registry redesign. Dual-written with the '
  '9 legacy section columns (executive_summary, problem_section, features, '
  'architecture, tech_stack, timeline, pricing, about_section, next_steps, '
  'comparison) until Phase 5 drops them. Read path still uses the legacy '
  'columns. See docs/architecture/supabase-schema-playbook.md and '
  'lib/sections/registry.ts.';
