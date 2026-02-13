-- Add generate_contract to the jobs CHECK constraint
ALTER TABLE jobs DROP CONSTRAINT jobs_job_type_check;
ALTER TABLE jobs ADD CONSTRAINT jobs_job_type_check
  CHECK (job_type = ANY(ARRAY['generate_proposal','parse_readme','extract_text','generate_contract']));

-- Recreate claim_next_job RPC with generate_contract in defaults
CREATE OR REPLACE FUNCTION public.claim_next_job(
  p_job_types text[] DEFAULT ARRAY['generate_proposal','parse_readme','extract_text','generate_contract']
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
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
$function$;
