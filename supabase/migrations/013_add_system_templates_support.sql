-- Allow system templates with NULL org_id
ALTER TABLE templates ALTER COLUMN org_id DROP NOT NULL;

-- Add is_system flag to distinguish system templates from user templates
ALTER TABLE templates ADD COLUMN IF NOT EXISTS is_system boolean DEFAULT false;

-- Add RLS policy for reading system templates (any authenticated user)
CREATE POLICY "Anyone can view system templates"
  ON templates FOR SELECT
  USING (is_system = true AND org_id IS NULL);

-- Seed 6 industry starter templates
INSERT INTO templates (name, description, type, industry, project_type, sections_config, is_system, org_id, data) VALUES
(
  'Web Application',
  'Full-stack web application with architecture, tech stack, and deployment plan',
  'proposal', 'technology', 'web_app',
  '["Cover","Summary","Problem","Features","Architecture","Tech Stack","Timeline","Pricing","About","Next Steps"]',
  true, NULL,
  '{"project_name":"Web Application Project","subtitle":"Modern, scalable web application","pricing":{"intro":"Investment breakdown for the full project lifecycle","rows":[],"total_label":"Total Project Investment","total_amount":"","notes":["<strong style=\"color: var(--gold);\">Payment Terms:</strong> 50% deposit to begin, 25% at prototype review, 25% upon delivery."]}}'
),
(
  'Mobile App',
  'Cross-platform mobile application with native performance',
  'proposal', 'technology', 'mobile_app',
  '["Cover","Summary","Problem","Features","Architecture","Tech Stack","Timeline","Pricing","About","Next Steps"]',
  true, NULL,
  '{"project_name":"Mobile App Project","subtitle":"Cross-platform mobile experience","pricing":{"intro":"Investment breakdown for mobile development","rows":[],"total_label":"Total Project Investment","total_amount":"","notes":["<strong style=\"color: var(--gold);\">Payment Terms:</strong> 50% deposit to begin, 25% at prototype review, 25% upon delivery."]}}'
),
(
  'AI & Automation',
  'AI-powered automation system with intelligent workflows',
  'proposal', 'technology', 'ai_automation',
  '["Cover","Summary","Problem","Features","Architecture","Tech Stack","Timeline","Pricing","About","Next Steps"]',
  true, NULL,
  '{"project_name":"AI Automation Project","subtitle":"Intelligent automation for your business","pricing":{"intro":"Investment breakdown for AI solution development","rows":[],"total_label":"Total Project Investment","total_amount":"","notes":["<strong style=\"color: var(--gold);\">Payment Terms:</strong> 50% deposit to begin, 25% at prototype review, 25% upon delivery."]}}'
),
(
  'Marketing Campaign',
  'Strategic marketing campaign without technical architecture sections',
  'proposal', 'marketing', 'marketing',
  '["Cover","Summary","Problem","Features","Timeline","Pricing","About","Next Steps"]',
  true, NULL,
  '{"project_name":"Marketing Campaign","subtitle":"Strategic campaign to drive growth","pricing":{"intro":"Campaign investment breakdown","rows":[],"total_label":"Total Campaign Investment","total_amount":"","notes":["<strong style=\"color: var(--gold);\">Payment Terms:</strong> 50% deposit to begin, 25% at midpoint review, 25% upon completion."]}}'
),
(
  'Consulting Engagement',
  'Professional consulting with methodology-focused approach sections',
  'proposal', 'consulting', 'consulting',
  '["Cover","Summary","Problem","Features","Timeline","Pricing","About","Next Steps"]',
  true, NULL,
  '{"project_name":"Consulting Engagement","subtitle":"Expert guidance for strategic outcomes","pricing":{"intro":"Engagement investment breakdown","rows":[],"total_label":"Total Engagement Investment","total_amount":"","notes":["<strong style=\"color: var(--gold);\">Payment Terms:</strong> 50% retainer to begin, 25% at midpoint, 25% upon final delivery."]}}'
),
(
  'Design Project',
  'Design project with design system section instead of tech stack',
  'proposal', 'design', 'design',
  '["Cover","Summary","Problem","Features","Architecture","Timeline","Pricing","About","Next Steps"]',
  true, NULL,
  '{"project_name":"Design Project","subtitle":"Beautiful, user-centered design","pricing":{"intro":"Design investment breakdown","rows":[],"total_label":"Total Design Investment","total_amount":"","notes":["<strong style=\"color: var(--gold);\">Payment Terms:</strong> 50% deposit to begin, 25% at concept review, 25% upon final delivery."]}}'
);
