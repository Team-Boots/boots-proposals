-- Add auto_saved_at to proposals for tracking last auto-save
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS auto_saved_at timestamptz;

-- Proposal versions for history/recovery
CREATE TABLE IF NOT EXISTS proposal_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations(id),
  version_number int NOT NULL,
  data jsonb NOT NULL,
  saved_by uuid REFERENCES auth.users(id),
  save_type text NOT NULL CHECK (save_type IN ('auto', 'manual', 'publish')),
  created_at timestamptz DEFAULT now(),
  UNIQUE(proposal_id, version_number)
);

ALTER TABLE proposal_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own org versions"
  ON proposal_versions FOR SELECT
  USING (org_id = (SELECT active_org_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Users can insert own org versions"
  ON proposal_versions FOR INSERT
  WITH CHECK (org_id = (SELECT active_org_id FROM profiles WHERE id = auth.uid()));

CREATE INDEX IF NOT EXISTS idx_proposal_versions_proposal ON proposal_versions(proposal_id, version_number DESC);
