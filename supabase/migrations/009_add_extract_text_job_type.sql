-- Add extract_text to allowed job types
ALTER TABLE jobs DROP CONSTRAINT jobs_job_type_check;
ALTER TABLE jobs ADD CONSTRAINT jobs_job_type_check CHECK (job_type = ANY (ARRAY['generate_proposal'::text, 'parse_readme'::text, 'extract_text'::text]));
