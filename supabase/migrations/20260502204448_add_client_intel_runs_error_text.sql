-- Add error_text column to client_intel_runs so failed pipeline runs can
-- carry a human-readable failure reason. Populated by the worker's
-- withRunFailure wrapper and by the cancel API route.

ALTER TABLE public.client_intel_runs
  ADD COLUMN error_text text;

COMMENT ON COLUMN public.client_intel_runs.error_text IS
  'Failure reason when status=failed. Populated by worker on handler throw or by cancel API. Null while run is in flight or on success.';
