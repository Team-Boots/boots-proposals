-- Migration: integrations_pgmq_enqueue_wrapper
-- Purpose: SECURITY DEFINER wrapper so app code can enqueue to pgmq queues
--          without exposing the pgmq schema to PostgREST.
-- Scope:   Additive. Service role only.
-- Depends on: pgmq extension (schema = pgmq); ingestion_queue already created
--             in 20260415155135_integrations_source_documents_and_ime_link.sql

CREATE OR REPLACE FUNCTION public.ingestion_enqueue(
  queue_name text,
  payload    jsonb
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pgmq
AS $$
DECLARE
  msg_id bigint;
BEGIN
  IF queue_name IS NULL OR length(queue_name) = 0 THEN
    RAISE EXCEPTION 'ingestion_enqueue: queue_name must be non-empty';
  END IF;
  IF payload IS NULL THEN
    RAISE EXCEPTION 'ingestion_enqueue: payload must not be null';
  END IF;

  msg_id := pgmq.send(queue_name, payload);
  RETURN msg_id;
END;
$$;

COMMENT ON FUNCTION public.ingestion_enqueue(text, jsonb) IS
  'Enqueue a job onto a pgmq queue. Returns msg_id. Service role only.';

REVOKE ALL ON FUNCTION public.ingestion_enqueue(text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ingestion_enqueue(text, jsonb) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ingestion_enqueue(text, jsonb) TO service_role;
