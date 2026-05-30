-- Migration: add_proposal_context_proposal_id_unique
-- Purpose: Add UNIQUE index on proposal_context.proposal_id so the API's
--          upsert(..., { onConflict: 'proposal_id' }) succeeds. Without this,
--          POST /api/proposals/context returns 500 (Postgres 42P10) and the
--          table never receives rows. Regression introduced in PR #197.
-- Scope:   Additive (new unique index on existing table)
-- Depends on: 20260424120000_add_proposal_context_table.sql

CREATE UNIQUE INDEX IF NOT EXISTS proposal_context_proposal_id_key
  ON public.proposal_context (proposal_id);
