-- Migration: 20260508000000_add_clients_prospect_column
-- Purpose:   Upload Docs PR 5 — adds clients.prospect so the
--            extract_deal_brief handler can auto-create a row
--            (prospect=true) when extraction names a client that
--            does not exist in the org's clients table. The same
--            handler then dispatches a client_intel_run on the new row.
-- Scope:     Additive. Existing rows default to prospect=false.
--            No backfill required.
-- Depends on: public.clients.

-- =====================================================
-- 1. prospect column — flags an auto-created client
-- =====================================================
ALTER TABLE public.clients
  ADD COLUMN prospect BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.clients.prospect IS
  'TRUE when the row was auto-created by the upload-docs extract_deal_brief handler before any human confirmed the client. Flip to FALSE when the client is verified. Filtered index clients_org_prospect_idx narrows the prospect-list read path.';

-- =====================================================
-- 2. partial index — prospect list read path
-- =====================================================
CREATE INDEX clients_org_prospect_idx
  ON public.clients (org_id)
  WHERE prospect = true;
