-- Add columns to persist template section config on proposals.
-- sections_included: which canonical tabs are active (e.g. ["Cover","Problem","Pricing"])
-- template_labels: maps canonical tab names to custom template labels
--   e.g. {"Problem": "Why You Need Expert Representation"}

ALTER TABLE proposals ADD COLUMN IF NOT EXISTS sections_included jsonb DEFAULT NULL;
ALTER TABLE proposals ADD COLUMN IF NOT EXISTS template_labels jsonb DEFAULT NULL;
