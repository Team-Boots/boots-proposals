-- Add columns for strategy approval workflow
-- strategy_output: raw Strategist output, stored when pipeline pauses at awaiting_strategy_approval
-- approved_strategy: user-approved (possibly modified) strategy that Writer reads instead of original

ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS strategy_output jsonb DEFAULT NULL;
ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS approved_strategy jsonb DEFAULT NULL;
