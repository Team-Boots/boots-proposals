-- Drop templates table and all related objects
-- Templates feature is removed — proposals are generated via AI conversation, not templates.
-- Related migrations: 001, 012, 013

DROP TABLE IF EXISTS templates CASCADE;
