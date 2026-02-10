-- ============================================================
-- MIGRATION 003: Add org_id to all existing data tables
-- ============================================================

-- Step 1: Create a default org for existing data
INSERT INTO organizations (id, name, slug, plan, max_members, max_proposals, max_contracts)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Boots On The Ground AI',
  'boots-ai',
  'enterprise',
  100, 10000, 10000
);

-- Step 2: Add org_id columns (nullable first for migration)

ALTER TABLE proposals ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE contracts ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE clients ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE services ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE templates ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE reports ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE page_views ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;

-- Step 3: Backfill existing rows to the default org
UPDATE proposals SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE contracts SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE clients SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE services SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE templates SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE reports SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE page_views SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;

-- Step 4: Make org_id NOT NULL
ALTER TABLE proposals ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE contracts ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE clients ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE services ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE templates ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE reports ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE page_views ALTER COLUMN org_id SET NOT NULL;

-- Step 5: Add indexes for org_id on all tables
CREATE INDEX idx_proposals_org ON proposals(org_id);
CREATE INDEX idx_contracts_org ON contracts(org_id);
CREATE INDEX idx_clients_org ON clients(org_id);
CREATE INDEX idx_services_org ON services(org_id);
CREATE INDEX idx_templates_org ON templates(org_id);
CREATE INDEX idx_reports_org ON reports(org_id);
CREATE INDEX idx_page_views_org ON page_views(org_id);

-- Composite indexes for common queries
CREATE INDEX idx_proposals_org_status ON proposals(org_id, status);
CREATE INDEX idx_proposals_org_updated ON proposals(org_id, updated_at DESC);
CREATE INDEX idx_contracts_org_status ON contracts(org_id, status);
CREATE INDEX idx_contracts_org_updated ON contracts(org_id, updated_at DESC);
CREATE INDEX idx_clients_org_status ON clients(org_id, status);
CREATE INDEX idx_reports_org_status ON reports(org_id, status);
