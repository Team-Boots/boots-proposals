-- Migration: normalize subscription source-of-truth (one row per org).
--
-- Issue #237 Phase 1. Live audit (2026-04-30) on staging:
--   orgs_with_duplicates = 2, total_duplicate_rows = 4, drift_count = 2.
--
-- Steps:
--   1. Delete duplicate public.subscriptions rows per org, keeping the most
--      recent by (updated_at desc, created_at desc, id desc).
--   2. Re-sync public.organizations.stripe_subscription_id from the surviving
--      subscription row.
--   3. Add FK and hot-path indexes that should have existed already
--      (subscriptions.org_id is an FK; the two organizations.stripe_* columns
--      are looked up on every Stripe webhook).
--   4. Defensive post-condition check: raise if duplicates or drift remain.
--
-- This migration does NOT add a UNIQUE(org_id) index on subscriptions. That
-- belongs to Issue #237 Phase 4 (0A.3) and depends on the Stripe webhook
-- being switched from raw INSERT to UPSERT first, otherwise checkout flows
-- will start failing in production.
--
-- Idempotent: re-running on a clean table is a no-op.

-- 1. Delete duplicate subscription rows --------------------------------------

WITH ranked AS (
  SELECT
    id,
    org_id,
    ROW_NUMBER() OVER (
      PARTITION BY org_id
      ORDER BY updated_at DESC NULLS LAST,
               created_at DESC NULLS LAST,
               id DESC
    ) AS rn
  FROM public.subscriptions
)
DELETE FROM public.subscriptions s
USING ranked r
WHERE s.id = r.id
  AND r.rn > 1;

-- 2. Re-sync organizations.stripe_subscription_id from surviving row ---------

UPDATE public.organizations o
SET
  stripe_subscription_id = s.stripe_subscription_id,
  updated_at = now()
FROM public.subscriptions s
WHERE s.org_id = o.id
  AND o.stripe_subscription_id IS DISTINCT FROM s.stripe_subscription_id;

-- 3. FK and hot-path indexes -------------------------------------------------

CREATE INDEX IF NOT EXISTS subscriptions_org_id_idx
  ON public.subscriptions (org_id);

CREATE INDEX IF NOT EXISTS organizations_stripe_customer_id_idx
  ON public.organizations (stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS organizations_stripe_subscription_id_idx
  ON public.organizations (stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;

-- 4. Defensive post-condition check ------------------------------------------

DO $$
DECLARE
  v_duplicate_orgs   integer;
  v_drift_orgs       integer;
BEGIN
  SELECT COUNT(*) INTO v_duplicate_orgs
  FROM (
    SELECT org_id
    FROM public.subscriptions
    GROUP BY org_id
    HAVING COUNT(*) > 1
  ) d;

  SELECT COUNT(*) INTO v_drift_orgs
  FROM public.organizations o
  JOIN public.subscriptions s ON s.org_id = o.id
  WHERE o.stripe_subscription_id IS DISTINCT FROM s.stripe_subscription_id
    AND o.stripe_subscription_id IS NOT NULL
    AND s.stripe_subscription_id IS NOT NULL;

  IF v_duplicate_orgs > 0 THEN
    RAISE EXCEPTION
      'subscription normalization failed: % orgs still have duplicate rows',
      v_duplicate_orgs;
  END IF;

  IF v_drift_orgs > 0 THEN
    RAISE EXCEPTION
      'subscription re-sync failed: % orgs still drifted from subscriptions row',
      v_drift_orgs;
  END IF;
END $$;
