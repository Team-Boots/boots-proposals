-- 022: Add 'company_profile' to org_brain content_type CHECK constraint
-- Magic Onboarding inserts content_type='company_profile' but the original
-- CHECK constraint (migration 017) only allows: service, pricing, voice,
-- case_study, proposal_pattern.

-- Drop existing constraint and recreate with the new value
ALTER TABLE org_brain DROP CONSTRAINT IF EXISTS org_brain_content_type_check;
ALTER TABLE org_brain ADD CONSTRAINT org_brain_content_type_check
  CHECK (content_type IN (
    'service', 'pricing', 'voice', 'case_study', 'proposal_pattern', 'company_profile'
  ));
