-- Migration 020: Prospect Intelligence
-- Adds website_url to clients + prospect_intelligence cache table
-- check_rls: enabled on prospect_intelligence

-- Add website_url to clients table
ALTER TABLE clients ADD COLUMN IF NOT EXISTS website_url TEXT;

-- Add website_url to proposals table (so boots-brain can read it when claiming)
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS website_url TEXT;

-- New table: cached prospect research results
CREATE TABLE prospect_intelligence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    prospect_name TEXT NOT NULL,
    website_url TEXT,
    profile JSONB NOT NULL DEFAULT '{}',
    cached_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(org_id, prospect_name)
);

ALTER TABLE prospect_intelligence ENABLE ROW LEVEL SECURITY;

-- RLS: org isolation (same pattern as client_intelligence)
CREATE POLICY prospect_intel_org_isolation ON prospect_intelligence
    FOR ALL USING (org_id = active_org_id());

-- Service role bypass for boots-brain worker
CREATE POLICY prospect_intel_service ON prospect_intelligence
    FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Index for fast lookups
CREATE INDEX idx_prospect_intel_org_name ON prospect_intelligence(org_id, prospect_name);
