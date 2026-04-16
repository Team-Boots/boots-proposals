-- Migration: integrations_embedding_provenance
-- Purpose: Add embedding provenance columns for skip-re-embed guard.
--          Enables detecting stale embeddings without re-embedding.
-- Scope:   Additive. No data changes.
-- Depends on: source_documents + client_intelligence tables

ALTER TABLE public.source_documents
  ADD COLUMN embedding_model       text,
  ADD COLUMN embedding_text_sha256 bytea;

ALTER TABLE public.client_intelligence
  ADD COLUMN embedding_model       text,
  ADD COLUMN embedding_text_sha256 bytea;

CREATE INDEX source_documents_embedding_text_sha256_idx
  ON public.source_documents (embedding_text_sha256)
  WHERE embedding_text_sha256 IS NOT NULL;
