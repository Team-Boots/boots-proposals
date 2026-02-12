-- Add completed_onboarding flag to organizations
ALTER TABLE organizations ADD COLUMN completed_onboarding BOOLEAN NOT NULL DEFAULT false;
