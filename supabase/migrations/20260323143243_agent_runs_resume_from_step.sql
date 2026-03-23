-- Add columns to support resume-from-step pipeline recovery.
-- When the reviewer (or any step) fails, the brain caches the writer output
-- and records which step failed. On retry, the portal can pass resume_from
-- so the brain skips completed steps and replays only the failed one.

ALTER TABLE public.agent_runs
  ADD COLUMN IF NOT EXISTS cached_writer_output jsonb,
  ADD COLUMN IF NOT EXISTS failed_step text,
  ADD COLUMN IF NOT EXISTS resume_from text;

COMMENT ON COLUMN public.agent_runs.cached_writer_output IS 'Writer output JSON cached before reviewer runs — used to resume without re-running writer';
COMMENT ON COLUMN public.agent_runs.failed_step IS 'Which pipeline step caused the failure (e.g. reviewer, writer, strategist)';
COMMENT ON COLUMN public.agent_runs.resume_from IS 'Step to resume from on retry (set by portal when triggering retry)';
