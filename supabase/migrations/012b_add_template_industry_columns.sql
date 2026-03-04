-- Add industry/project_type to templates for categorization
ALTER TABLE templates ADD COLUMN IF NOT EXISTS industry text DEFAULT '';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS project_type text DEFAULT '';

-- Add sections_config to templates for customizable section lists
ALTER TABLE templates ADD COLUMN IF NOT EXISTS sections_config jsonb DEFAULT '[]';
