-- Enhanced view tracking with engagement data
ALTER TABLE page_views ADD COLUMN IF NOT EXISTS duration_seconds int DEFAULT 0;
ALTER TABLE page_views ADD COLUMN IF NOT EXISTS sections_viewed jsonb DEFAULT '[]';
ALTER TABLE page_views ADD COLUMN IF NOT EXISTS device_type text DEFAULT '';
ALTER TABLE page_views ADD COLUMN IF NOT EXISTS country text DEFAULT '';

-- Update CHECK constraint to include 'report'
ALTER TABLE page_views DROP CONSTRAINT IF EXISTS page_views_document_type_check;
ALTER TABLE page_views ADD CONSTRAINT page_views_document_type_check
  CHECK (document_type IN ('proposal', 'contract', 'report'));

-- Index for analytics queries
CREATE INDEX IF NOT EXISTS idx_page_views_doc_date
  ON page_views(document_type, document_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_views_org_date
  ON page_views(org_id, viewed_at DESC);
