-- Create templates table for proposal, contract, and report templates
-- This table was missing from the original migration, causing "Load Template" to fail silently.

CREATE TABLE IF NOT EXISTS templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL CHECK (type IN ('proposal', 'contract', 'report')),
  data JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS: Only authenticated (admin) access via supabaseAdmin() service role
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No public access to templates" ON templates FOR ALL USING (false);

-- Auto-update updated_at timestamp
CREATE TRIGGER templates_updated_at BEFORE UPDATE ON templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Seed starter proposal template
INSERT INTO templates (name, description, type, data) VALUES (
  'Standard Project Proposal',
  'A general-purpose project proposal template with all sections pre-filled as a starting point.',
  'proposal',
  '{
    "project_name": "Project Name",
    "client_name": "",
    "subtitle": "A brief, compelling description of the project",
    "prepared_for": "Client Name / Organization",
    "cover_footer_text": "Boots On The Ground AI | Aurora, IL | AI Solutions for Small Business",
    "date": "",
    "version": "1.0",
    "executive_summary": {
      "overview_paragraphs": [
        "This proposal outlines a comprehensive solution designed to address your core business needs. Our approach combines proven technology with practical implementation to deliver measurable results.",
        "We have carefully evaluated your requirements and designed a phased approach that minimizes risk while maximizing value delivery at each stage."
      ],
      "cards": [
        {"icon": "target", "title": "Goal-Oriented", "text": "Focused on delivering measurable business outcomes"},
        {"icon": "zap", "title": "Fast Delivery", "text": "Phased approach with working software at each milestone"},
        {"icon": "shield", "title": "Production-Ready", "text": "Built with security and scalability from day one"},
        {"icon": "user", "title": "User-Centered", "text": "Designed around your team''s actual workflow"}
      ]
    },
    "problem_section": {
      "title": "Why This Matters",
      "paragraphs": ["Describe the core challenge or opportunity that this project addresses."]
    },
    "features": {
      "intro": "Our solution includes the following key capabilities:",
      "items": [
        {"title": "Core Feature", "text": "Description of the primary feature and its business value."},
        {"title": "Integration", "text": "How this connects with your existing systems and workflows."},
        {"title": "Reporting", "text": "Built-in analytics and reporting for visibility into performance."}
      ]
    },
    "architecture": {
      "intro": "The system is built on a modern, scalable architecture:",
      "rows": [
        {"boxes": [{"label": "Frontend", "sub": "React / Next.js", "type": "compute"}]},
        {"boxes": [{"label": "API Layer", "sub": "REST / GraphQL", "type": "compute"}]},
        {"boxes": [{"label": "Database", "sub": "PostgreSQL", "type": "storage"}]}
      ],
      "note": "Full interactive architecture diagram available in supplementary materials"
    },
    "tech_stack": [
      {"name": "React", "role": "Frontend framework"},
      {"name": "Next.js", "role": "Server-side rendering and API routes"},
      {"name": "PostgreSQL", "role": "Primary database"},
      {"name": "Vercel", "role": "Hosting and deployment"}
    ],
    "timeline": [
      {"phase": "Phase 1", "title": "Discovery & Setup", "duration": "Week 1 &mdash; 1 week", "details": ["Requirements gathering", "Environment setup", "Initial architecture"], "completed": false},
      {"phase": "Phase 2", "title": "Core Development", "duration": "Weeks 2-4 &mdash; 3 weeks", "details": ["Core feature development", "API integration", "Database setup"], "completed": false},
      {"phase": "Phase 3", "title": "Testing & Launch", "duration": "Weeks 5-6 &mdash; 2 weeks", "details": ["QA testing", "User acceptance testing", "Production deployment"], "completed": false}
    ],
    "pricing": {
      "intro": "Investment breakdown by project phase:",
      "rows": [
        {"phase": "Phase 1: Discovery & Setup", "includes": "Requirements, architecture, environment", "amount": "$2,500", "note": ""},
        {"phase": "Phase 2: Core Development", "includes": "Feature build, integrations, database", "amount": "$7,500", "note": ""},
        {"phase": "Phase 3: Testing & Launch", "includes": "QA, UAT, deployment, training", "amount": "$2,500", "note": ""}
      ],
      "total_label": "Total Project Investment",
      "total_amount": "$12,500",
      "notes": ["<strong style=\"color: var(--gold);\">Payment Terms:</strong> 50% deposit to begin, 25% at prototype review, 25% upon delivery."]
    }
  }'::jsonb
);

-- Seed starter contract template
INSERT INTO templates (name, description, type, data) VALUES (
  'Standard Services Agreement',
  'A general-purpose services agreement template with standard terms.',
  'contract',
  '{
    "title": "Services Agreement",
    "project_name": "Project Name",
    "client_name": "",
    "provider_name": "Boots On The Ground AI",
    "effective_date": "",
    "scope_description": "Provider will deliver the services described in the associated project proposal.",
    "scope_deliverables": ["Project deliverable 1", "Project deliverable 2", "Project deliverable 3"],
    "payment_deposit": "50%",
    "payment_prototype": "25%",
    "payment_final": "25%",
    "payment_methods": "Zelle, Venmo, ACH transfer, or check",
    "late_fee_terms": "Invoices unpaid after 15 days will incur a 1.5% monthly late fee.",
    "ip_option": "A",
    "ip_details": "",
    "revision_rounds": 2,
    "revision_rate": "$150/hour",
    "timeline_days": "",
    "prototype_review_days": 5,
    "maintenance_tier": "none",
    "maintenance_rate": "",
    "confidentiality_years": 2,
    "termination_notice_days": 14,
    "governing_state": "Illinois",
    "total_value": "",
    "notes": ""
  }'::jsonb
);
