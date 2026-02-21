-- Migration 019: Index on agent_runs(proposal_id)
-- Created: 2026-02-20
-- Improves Realtime subscription query performance when filtering
-- agent_runs by proposal_id during Brain generation polling.

CREATE INDEX IF NOT EXISTS idx_agent_runs_proposal_id ON agent_runs(proposal_id);
