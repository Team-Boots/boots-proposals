-- supabase/migrations/017_ai_brain_schema.sql

-- 1. Enable pgvector (safe to run multiple times)
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Org Brain — organization's persistent knowledge base
-- Phase 1: no embeddings yet (those come in Phase 2 with embedding pipeline)
-- The vector column is created now so schema is forward-compatible
CREATE TABLE org_brain (
  id            uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id        uuid REFERENCES organizations NOT NULL,
  content_type  text NOT NULL CHECK (content_type IN (
                  'service', 'pricing', 'voice', 'case_study', 'proposal_pattern'
                )),
  content_text  text NOT NULL,
  embedding     vector(1536),       -- populated in Phase 2
  metadata      jsonb DEFAULT '{}',
  created_at    timestamptz DEFAULT now()
);
ALTER TABLE org_brain ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org_brain_org_isolation" ON org_brain
  USING (org_id = active_org_id());
CREATE INDEX org_brain_org_idx ON org_brain(org_id);
-- check_rls: enabled

-- 3. Client Intelligence — per-client accumulated knowledge
CREATE TABLE client_intelligence (
  id             uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id         uuid REFERENCES organizations NOT NULL,
  client_id      uuid REFERENCES clients,
  client_name    text NOT NULL,
  psychographics jsonb DEFAULT '{}',
  deal_history   jsonb DEFAULT '[]',
  embedding      vector(1536),       -- populated in Phase 2
  updated_at     timestamptz DEFAULT now()
);
ALTER TABLE client_intelligence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "client_intelligence_org_isolation" ON client_intelligence
  USING (org_id = active_org_id());
CREATE INDEX client_intel_org_client_idx ON client_intelligence(org_id, client_name);
-- check_rls: enabled

-- 4. Agent Runs — live progress table (Supabase Realtime source)
CREATE TABLE agent_runs (
  id                 uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id             uuid REFERENCES organizations NOT NULL,
  proposal_id        uuid REFERENCES proposals,
  status             text DEFAULT 'thinking' CHECK (status IN (
                       'thinking', 'strategizing', 'writing', 'reviewing', 'done', 'failed'
                     )),
  current_step       text,
  internal_log       jsonb DEFAULT '[]',
  needs_human_review boolean DEFAULT false,
  created_at         timestamptz DEFAULT now(),
  updated_at         timestamptz DEFAULT now()
);
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agent_runs_org_isolation" ON agent_runs
  USING (org_id = active_org_id());
-- Enable Realtime so frontend can subscribe
ALTER PUBLICATION supabase_realtime ADD TABLE agent_runs;
-- check_rls: enabled

-- 5. Proposals table amendments (handshake + Brain Dump columns)
ALTER TABLE proposals
  ADD COLUMN IF NOT EXISTS brain_status text DEFAULT NULL
    CHECK (brain_status IN ('queued', 'processing', 'content_generated', 'failed') OR brain_status IS NULL),
  ADD COLUMN IF NOT EXISTS requirements_context text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS generated_by_brain boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS needs_human_review boolean DEFAULT false;

CREATE INDEX proposals_brain_status_idx ON proposals(brain_status)
  WHERE brain_status IS NOT NULL;
