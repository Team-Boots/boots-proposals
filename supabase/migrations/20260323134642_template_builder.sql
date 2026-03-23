-- ============================================================
-- Template Builder — Phase 1 Migration
-- Extends templates table, seeds system templates, adds RLS
-- Safe to run: uses IF NOT EXISTS, ON CONFLICT DO NOTHING
-- ============================================================

-- STEP 1: Add missing columns to existing templates table
ALTER TABLE public.templates
  ADD COLUMN IF NOT EXISTS badge text DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_featured boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS ai_fill_config jsonb DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS usage_count integer DEFAULT 0;

-- Expand type constraint to include sow + executive_summary
ALTER TABLE public.templates
  DROP CONSTRAINT IF EXISTS templates_type_check;
ALTER TABLE public.templates
  ADD CONSTRAINT templates_type_check CHECK (type = ANY (ARRAY[
    'proposal','contract','sow','executive_summary'
  ]));

-- STEP 2: Add template_id FK to proposals and contracts
ALTER TABLE public.proposals
  ADD COLUMN IF NOT EXISTS template_id uuid REFERENCES public.templates(id) ON DELETE SET NULL;
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS template_id uuid REFERENCES public.templates(id) ON DELETE SET NULL;

-- STEP 3: RLS Policies for templates
-- System templates visible to all authenticated users
DROP POLICY IF EXISTS "Anyone can view system templates" ON public.templates;
CREATE POLICY "Anyone can view system templates"
  ON public.templates FOR SELECT
  USING (is_system = true);

-- Org templates visible only to org members
DROP POLICY IF EXISTS "Org members can view their templates" ON public.templates;
CREATE POLICY "Org members can view their templates"
  ON public.templates FOR SELECT
  USING (org_id = (SELECT active_org_id FROM public.profiles WHERE id = auth.uid()));

-- Org members can insert/update/delete their own templates
DROP POLICY IF EXISTS "Org members can manage their templates" ON public.templates;
CREATE POLICY "Org members can manage their templates"
  ON public.templates FOR ALL
  USING (org_id = (SELECT active_org_id FROM public.profiles WHERE id = auth.uid()));

-- STEP 4: Usage count trigger
CREATE OR REPLACE FUNCTION increment_template_usage()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.template_id IS NOT NULL THEN
    UPDATE public.templates SET usage_count = usage_count + 1 WHERE id = NEW.template_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_increment_template_usage ON public.proposals;
CREATE TRIGGER trg_increment_template_usage
  AFTER INSERT ON public.proposals
  FOR EACH ROW EXECUTE FUNCTION increment_template_usage();

DROP TRIGGER IF EXISTS trg_increment_contract_template_usage ON public.contracts;
CREATE TRIGGER trg_increment_contract_template_usage
  AFTER INSERT ON public.contracts
  FOR EACH ROW EXECUTE FUNCTION increment_template_usage();

-- ============================================================
-- STEP 5: Seed 12 system templates
-- ============================================================

INSERT INTO public.templates (
  name, description, type, industry, project_type,
  sections_config, data, is_system, is_featured, badge, ai_fill_config
) VALUES

-- ── CYBERSECURITY / IT ──────────────────────────────────────

(
  'Zero Trust Security Proposal',
  'Enterprise-grade ZTA proposal covering identity, network segmentation, and endpoint controls.',
  'proposal', 'Cybersecurity / IT', 'Zero Trust Architecture',
  '[
    {"key":"executive_summary","label":"Executive Summary","required":true,"proposal_column":"executive_summary"},
    {"key":"problem_section","label":"Problem Statement","required":true,"proposal_column":"problem_section"},
    {"key":"features","label":"Proposed Solution","required":true,"proposal_column":"features"},
    {"key":"architecture","label":"Architecture Overview","required":false,"proposal_column":"architecture"},
    {"key":"timeline","label":"Timeline","required":true,"proposal_column":"timeline"},
    {"key":"pricing","label":"Pricing","required":true,"proposal_column":"pricing"},
    {"key":"next_steps","label":"Next Steps","required":true,"proposal_column":"next_steps"}
  ]'::jsonb,
  '{}'::jsonb,
  true, true, 'Popular',
  '{"challenge_options":["Outdated perimeter security","No MFA or zero trust controls","Cloud migration security gaps","Compliance gaps (SOC 2, FedRAMP)","Lack of 24/7 threat monitoring"]}'::jsonb
),

(
  'Managed SOC Services MSA',
  'Master services agreement for ongoing SOC monitoring, incident response, and SLA commitments.',
  'contract', 'Cybersecurity / IT', 'Managed SOC',
  '[
    {"key":"parties","label":"Parties & Recitals","required":true},
    {"key":"services","label":"Services Overview","required":true},
    {"key":"sla","label":"SLA & Uptime","required":true},
    {"key":"pricing","label":"Pricing Schedule","required":true},
    {"key":"confidentiality","label":"Confidentiality","required":true},
    {"key":"liability","label":"Liability","required":false},
    {"key":"termination","label":"Termination","required":true},
    {"key":"signatures","label":"Signatures","required":true}
  ]'::jsonb,
  '{"payment_deposit":"50%","payment_prototype":"25%","payment_final":"25%","ip_option":"A","revision_rounds":2,"revision_rate":"$150/hour","confidentiality_years":3,"termination_notice_days":30,"governing_state":"Illinois"}'::jsonb,
  true, false, '',
  '{}'::jsonb
),

(
  'Penetration Testing SOW',
  'Scoped statement of work for internal/external pen testing engagements with rules of engagement.',
  'sow', 'Cybersecurity / IT', 'Penetration Testing',
  '[
    {"key":"engagement_overview","label":"Engagement Overview","required":true},
    {"key":"rules","label":"Rules of Engagement","required":true},
    {"key":"scope","label":"Scope Definition","required":true},
    {"key":"deliverables","label":"Deliverables","required":true},
    {"key":"timeline","label":"Timeline","required":true},
    {"key":"acceptance","label":"Acceptance Criteria","required":false},
    {"key":"signatures","label":"Signatures","required":true}
  ]'::jsonb,
  '{}'::jsonb,
  true, false, 'New',
  '{"challenge_options":["External attack surface exposure","Web application vulnerabilities","Internal lateral movement risk","Social engineering susceptibility","Compliance-driven pen test requirement"]}'::jsonb
),

(
  'IT Modernization Executive Summary',
  'One-pager summarizing a modernization initiative for C-suite and board review.',
  'executive_summary', 'Cybersecurity / IT', 'IT Modernization',
  '[
    {"key":"company_overview","label":"Company Overview","required":true},
    {"key":"current_state","label":"Current State","required":true},
    {"key":"recommended_approach","label":"Recommended Approach","required":true},
    {"key":"outcomes","label":"Expected Outcomes","required":true},
    {"key":"investment","label":"Investment Summary","required":true}
  ]'::jsonb,
  '{}'::jsonb,
  true, false, '',
  '{}'::jsonb
),

-- ── PROFESSIONAL SERVICES ───────────────────────────────────

(
  'Management Consulting Proposal',
  'Polished proposal for strategy, operations, or change management engagements.',
  'proposal', 'Professional Services', 'Management Consulting',
  '[
    {"key":"executive_summary","label":"Executive Summary","required":true,"proposal_column":"executive_summary"},
    {"key":"problem_section","label":"Understanding Your Challenge","required":true,"proposal_column":"problem_section"},
    {"key":"features","label":"Our Approach","required":true,"proposal_column":"features"},
    {"key":"about_section","label":"About Us","required":false,"proposal_column":"about_section"},
    {"key":"timeline","label":"Timeline","required":true,"proposal_column":"timeline"},
    {"key":"pricing","label":"Pricing","required":true,"proposal_column":"pricing"},
    {"key":"next_steps","label":"Next Steps","required":true,"proposal_column":"next_steps"}
  ]'::jsonb,
  '{}'::jsonb,
  true, true, 'Popular',
  '{"challenge_options":["Operational inefficiency","Organizational change management","Digital transformation planning","Revenue growth strategy","Post-merger integration"]}'::jsonb
),

(
  'Professional Services MSA',
  'Flexible master agreement for retainer or project-based professional services.',
  'contract', 'Professional Services', 'Retainer Agreement',
  '[
    {"key":"engagement_terms","label":"Engagement Terms","required":true},
    {"key":"services","label":"Services Description","required":true},
    {"key":"fees","label":"Fees & Invoicing","required":true},
    {"key":"confidentiality","label":"Confidentiality","required":true},
    {"key":"ip","label":"Intellectual Property","required":true},
    {"key":"dispute","label":"Dispute Resolution","required":false},
    {"key":"signatures","label":"Signatures","required":true}
  ]'::jsonb,
  '{"payment_deposit":"50%","payment_prototype":"25%","payment_final":"25%","ip_option":"B","revision_rounds":2,"revision_rate":"$150/hour","confidentiality_years":2,"termination_notice_days":14,"governing_state":"Illinois"}'::jsonb,
  true, false, '',
  '{}'::jsonb
),

(
  'Digital Transformation SOW',
  'Detailed SOW for a phased digital transformation program with milestones and deliverables.',
  'sow', 'Professional Services', 'Digital Transformation',
  '[
    {"key":"background","label":"Project Background","required":true},
    {"key":"objectives","label":"Objectives","required":true},
    {"key":"scope","label":"Scope","required":true},
    {"key":"out_of_scope","label":"Out of Scope","required":false},
    {"key":"milestones","label":"Milestones","required":true},
    {"key":"resources","label":"Resources","required":false},
    {"key":"pricing","label":"Pricing","required":true},
    {"key":"signatures","label":"Signatures","required":true}
  ]'::jsonb,
  '{}'::jsonb,
  true, false, '',
  '{}'::jsonb
),

-- ── AEC ─────────────────────────────────────────────────────

(
  'Commercial Construction Proposal',
  'Comprehensive proposal for commercial construction bids with cost breakdowns and compliance.',
  'proposal', 'AEC', 'Commercial Construction',
  '[
    {"key":"executive_summary","label":"Project Understanding","required":true,"proposal_column":"executive_summary"},
    {"key":"about_section","label":"Firm Qualifications","required":true,"proposal_column":"about_section"},
    {"key":"features","label":"Technical Approach","required":true,"proposal_column":"features"},
    {"key":"architecture","label":"Safety Plan","required":false,"proposal_column":"architecture"},
    {"key":"timeline","label":"Schedule","required":true,"proposal_column":"timeline"},
    {"key":"pricing","label":"Cost Estimate","required":true,"proposal_column":"pricing"},
    {"key":"next_steps","label":"Next Steps","required":true,"proposal_column":"next_steps"}
  ]'::jsonb,
  '{}'::jsonb,
  true, false, '',
  '{"challenge_options":["New commercial development","Tenant improvement / build-out","Infrastructure upgrade","Renovation or expansion","Mixed-use development"]}'::jsonb
),

(
  'AEC Design Services MSA',
  'Master agreement for architecture or engineering firms covering deliverables and revisions.',
  'contract', 'AEC', 'Design Services',
  '[
    {"key":"scope_of_services","label":"Scope of Services","required":true},
    {"key":"design_phases","label":"Design Phases","required":true},
    {"key":"client_responsibilities","label":"Client Responsibilities","required":false},
    {"key":"fees","label":"Fees","required":true},
    {"key":"revisions","label":"Revisions Policy","required":true},
    {"key":"termination","label":"Termination","required":true},
    {"key":"signatures","label":"Signatures","required":true}
  ]'::jsonb,
  '{"payment_deposit":"30%","payment_prototype":"40%","payment_final":"30%","revision_rounds":3,"revision_rate":"$125/hour","confidentiality_years":2,"termination_notice_days":30,"governing_state":"Illinois"}'::jsonb,
  true, true, 'Popular',
  '{}'::jsonb
),

(
  'Site Development SOW',
  'Scoped SOW for site prep, grading, and utility installation on commercial developments.',
  'sow', 'AEC', 'Site Development',
  '[
    {"key":"project_overview","label":"Project Overview","required":true},
    {"key":"site_conditions","label":"Site Conditions","required":true},
    {"key":"work_plan","label":"Work Plan","required":true},
    {"key":"permits","label":"Permits & Compliance","required":true},
    {"key":"schedule","label":"Schedule","required":true},
    {"key":"payment","label":"Payment Schedule","required":true},
    {"key":"signatures","label":"Signatures","required":true}
  ]'::jsonb,
  '{}'::jsonb,
  true, false, '',
  '{}'::jsonb
),

-- ── GOVERNMENT / FEDERAL ────────────────────────────────────

(
  'Federal IT Modernization Proposal',
  'FAR-compliant proposal for federal IT modernization or cloud migration RFPs.',
  'proposal', 'Government / Federal', 'Federal IT Modernization',
  '[
    {"key":"executive_summary","label":"Technical Approach","required":true,"proposal_column":"executive_summary"},
    {"key":"features","label":"Management Plan","required":true,"proposal_column":"features"},
    {"key":"about_section","label":"Past Performance","required":true,"proposal_column":"about_section"},
    {"key":"pricing","label":"Price / Cost Volume","required":true,"proposal_column":"pricing"},
    {"key":"architecture","label":"Compliance Matrix","required":true,"proposal_column":"architecture"},
    {"key":"next_steps","label":"Signatures","required":true,"proposal_column":"next_steps"}
  ]'::jsonb,
  '{}'::jsonb,
  true, true, 'Popular',
  '{"challenge_options":["Legacy system modernization","FedRAMP authorization","Cloud migration (AWS GovCloud / Azure Gov)","Cybersecurity framework compliance","Zero Trust implementation for federal agency"]}'::jsonb
),

(
  'Federal Professional Services SOW',
  'Government SOW with CDRL and deliverable tracking for professional services contracts.',
  'sow', 'Government / Federal', 'Federal Professional Services',
  '[
    {"key":"scope","label":"Scope","required":true},
    {"key":"cdrl","label":"CDRL","required":true},
    {"key":"period_of_performance","label":"Period of Performance","required":true},
    {"key":"staffing","label":"Staffing Plan","required":true},
    {"key":"quality","label":"Quality Assurance","required":true},
    {"key":"reporting","label":"Reporting","required":false},
    {"key":"signatures","label":"Signatures","required":true}
  ]'::jsonb,
  '{}'::jsonb,
  true, false, 'New',
  '{"challenge_options":["IT support services","Program management support","Training and development","Data analytics and reporting","Administrative and operational support"]}'::jsonb
)

ON CONFLICT DO NOTHING;
