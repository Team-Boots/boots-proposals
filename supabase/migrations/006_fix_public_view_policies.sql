-- ============================================================
-- MIGRATION 006: Scope public view policies to anon role only
-- ============================================================
-- The *_public_view policies previously applied to ALL roles,
-- which let authenticated users see published data from other orgs.
-- Scoping to 'anon' ensures tenant isolation for authenticated users
-- while preserving public access for unauthenticated page views.

DROP POLICY IF EXISTS "proposals_public_view" ON proposals;
CREATE POLICY "proposals_public_view" ON proposals FOR SELECT TO anon USING (
  status = 'published' AND slug IS NOT NULL
);

DROP POLICY IF EXISTS "contracts_public_view" ON contracts;
CREATE POLICY "contracts_public_view" ON contracts FOR SELECT TO anon USING (
  status IN ('sent', 'signed', 'active', 'completed') AND slug IS NOT NULL
);

DROP POLICY IF EXISTS "reports_public_view" ON reports;
CREATE POLICY "reports_public_view" ON reports FOR SELECT TO anon USING (
  status = 'published' AND slug IS NOT NULL
);
