-- Migration: integrations_pgmq_consumer_wrappers
-- Purpose: SECURITY DEFINER wrappers for pgmq read/delete/archive.
--          Mirrors the ingestion_enqueue pattern from 20260415220000.
-- Scope:   Additive. Service role only.
-- Depends on: pgmq extension; ingestion_queue already created
--             in 20260415155135_integrations_source_documents_and_ime_link.sql

-- Read N messages, claim with vt seconds visibility timeout.
CREATE OR REPLACE FUNCTION public.ingestion_read(
  queue_name text,
  vt         integer DEFAULT 300,
  qty        integer DEFAULT 1
)
RETURNS TABLE (msg_id bigint, read_ct integer, enqueued_at timestamptz, vt_at timestamptz, message jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pgmq
AS $$
BEGIN
  IF queue_name IS NULL OR length(queue_name) = 0 THEN
    RAISE EXCEPTION 'ingestion_read: queue_name must be non-empty';
  END IF;
  RETURN QUERY SELECT m.msg_id, m.read_ct, m.enqueued_at, m.vt, m.message
               FROM pgmq.read(queue_name, vt, qty) AS m;
END;
$$;

COMMENT ON FUNCTION public.ingestion_read(text, integer, integer) IS
  'Read messages from a pgmq queue with visibility timeout. Service role only.';

REVOKE ALL ON FUNCTION public.ingestion_read(text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ingestion_read(text, integer, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ingestion_read(text, integer, integer) TO service_role;


-- Delete after successful processing.
CREATE OR REPLACE FUNCTION public.ingestion_delete(queue_name text, msg_id bigint)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pgmq
AS $$
BEGIN
  IF queue_name IS NULL OR length(queue_name) = 0 THEN
    RAISE EXCEPTION 'ingestion_delete: queue_name must be non-empty';
  END IF;
  IF msg_id IS NULL THEN
    RAISE EXCEPTION 'ingestion_delete: msg_id must not be null';
  END IF;
  RETURN pgmq.delete(queue_name, msg_id);
END;
$$;

COMMENT ON FUNCTION public.ingestion_delete(text, bigint) IS
  'Delete a processed message from a pgmq queue. Service role only.';

REVOKE ALL ON FUNCTION public.ingestion_delete(text, bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ingestion_delete(text, bigint) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ingestion_delete(text, bigint) TO service_role;


-- Archive after max-retries-exceeded or permanent failure.
CREATE OR REPLACE FUNCTION public.ingestion_archive(queue_name text, msg_id bigint)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pgmq
AS $$
BEGIN
  IF queue_name IS NULL OR length(queue_name) = 0 THEN
    RAISE EXCEPTION 'ingestion_archive: queue_name must be non-empty';
  END IF;
  IF msg_id IS NULL THEN
    RAISE EXCEPTION 'ingestion_archive: msg_id must not be null';
  END IF;
  RETURN pgmq.archive(queue_name, msg_id);
END;
$$;

COMMENT ON FUNCTION public.ingestion_archive(text, bigint) IS
  'Archive a message (dead-letter) from a pgmq queue. Service role only.';

REVOKE ALL ON FUNCTION public.ingestion_archive(text, bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ingestion_archive(text, bigint) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ingestion_archive(text, bigint) TO service_role;
