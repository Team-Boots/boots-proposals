-- Add extract_text to claim_next_job default parameter
CREATE OR REPLACE FUNCTION claim_next_job(p_job_types text[] DEFAULT ARRAY['generate_proposal', 'parse_readme', 'extract_text'])
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE v_job_id uuid;
BEGIN
  SELECT id INTO v_job_id FROM jobs
  WHERE status = 'queued' AND job_type = ANY(p_job_types)
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  IF v_job_id IS NOT NULL THEN
    UPDATE jobs SET status = 'running', claimed_at = now(), updated_at = now()
    WHERE id = v_job_id;
  END IF;

  RETURN v_job_id;
END;
$$;
