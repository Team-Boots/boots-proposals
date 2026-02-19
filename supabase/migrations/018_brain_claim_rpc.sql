-- supabase/migrations/018_brain_claim_rpc.sql
-- Atomic claim function for the boots-brain Python worker.
-- Uses FOR UPDATE SKIP LOCKED to prevent race conditions when
-- multiple brain containers are running simultaneously.
CREATE OR REPLACE FUNCTION claim_next_brain_proposal()
RETURNS SETOF proposals
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  UPDATE proposals
  SET brain_status = 'processing'
  WHERE id = (
    SELECT id
    FROM proposals
    WHERE brain_status = 'queued'
    ORDER BY created_at ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING *;
END;
$$;
