-- Migration 023: Pilot Control Center
-- Adds is_test flag to organizations and launch_limit to system_settings
-- so admins can distinguish real pilot users from test orgs and dynamically
-- control the launch cap.

-- 1. Add is_test column to organizations (defaults false)
ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS is_test BOOLEAN NOT NULL DEFAULT false;

-- 2. Insert launch_limit into system_settings (idempotent via ON CONFLICT)
INSERT INTO system_settings (key, value)
VALUES ('launch_limit', '{"limit": 50}'::jsonb)
ON CONFLICT (key) DO NOTHING;
