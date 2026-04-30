-- Migration: add invoice linkage columns (subscription_id, contract_id, proposal_id) + indexes + backfill.
--
-- Issue #237 Phase 2 + Phase 3 combined (one logical change per PR rule).
--
-- Today public.invoices has org_id but no row-level link to which subscription
-- generated the charge, or which contract/proposal it relates to. Reconciliation,
-- lifecycle audits, and finance-to-delivery joins all require these links.
--
-- Steps:
--   1. Add nullable subscription_id / contract_id / proposal_id columns.
--   2. Add indexes on org_id (FK; verify existing) and the three new columns.
--   3. Backfill subscription_id from public.subscriptions via org_id match.
--      Deterministic now that 0A.1 (migration 20260430000000) enforced one
--      subscription row per org.
--
-- This migration does NOT add FK constraints. Those belong to 0A.3
-- (Issue #237 Phase 4) along with UNIQUE(subscriptions.org_id), which depends
-- on the Stripe webhook switching from raw INSERT to UPSERT first.
--
-- This migration does NOT touch app code. Reads still work; writes still work;
-- the new columns are nullable and unused until follow-up work wires them in.
--
-- Idempotent: ADD COLUMN IF NOT EXISTS, CREATE INDEX IF NOT EXISTS, and the
-- backfill UPDATE is guarded by `WHERE i.subscription_id IS NULL`.

-- 1. Add linkage columns ------------------------------------------------------

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS subscription_id uuid,
  ADD COLUMN IF NOT EXISTS contract_id     uuid,
  ADD COLUMN IF NOT EXISTS proposal_id     uuid;

-- 2. Indexes ------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS invoices_org_id_idx
  ON public.invoices (org_id);

CREATE INDEX IF NOT EXISTS invoices_subscription_id_idx
  ON public.invoices (subscription_id);

CREATE INDEX IF NOT EXISTS invoices_contract_id_idx
  ON public.invoices (contract_id);

CREATE INDEX IF NOT EXISTS invoices_proposal_id_idx
  ON public.invoices (proposal_id);

-- 3. Backfill subscription_id from one-per-org subscriptions ------------------

UPDATE public.invoices i
SET subscription_id = s.id
FROM public.subscriptions s
WHERE i.org_id = s.org_id
  AND i.subscription_id IS NULL;
