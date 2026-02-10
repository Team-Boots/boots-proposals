-- ============================================================
-- MIGRATION 004: Row-Level Security policies
-- ============================================================

-- Drop all existing RLS policies (from pre-multi-tenancy setup)
DROP POLICY IF EXISTS "Public can read published proposals" ON proposals;
DROP POLICY IF EXISTS "Public can read published contracts" ON contracts;
DROP POLICY IF EXISTS "Public can read published reports" ON reports;
DROP POLICY IF EXISTS "Admin can read page views" ON page_views;
DROP POLICY IF EXISTS "Anyone can insert page views" ON page_views;
DROP POLICY IF EXISTS "Admin full access on templates" ON templates;
DROP POLICY IF EXISTS "No public access to templates" ON templates;

-- Helper function: get user's active org_id from their profile
CREATE OR REPLACE FUNCTION public.active_org_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT active_org_id FROM profiles WHERE id = auth.uid()
$$;

-- Helper function: check if user has a given role (or higher) in their active org
CREATE OR REPLACE FUNCTION public.has_role(required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM org_members
    WHERE profile_id = auth.uid()
      AND org_id = public.active_org_id()
      AND role IN (
        CASE required_role
          WHEN 'viewer' THEN 'owner'
          WHEN 'member' THEN 'owner'
          WHEN 'admin' THEN 'owner'
          WHEN 'owner' THEN 'owner'
        END,
        CASE required_role
          WHEN 'viewer' THEN 'admin'
          WHEN 'member' THEN 'admin'
          WHEN 'admin' THEN 'admin'
          ELSE NULL
        END,
        CASE required_role
          WHEN 'viewer' THEN 'member'
          WHEN 'member' THEN 'member'
          ELSE NULL
        END,
        CASE required_role
          WHEN 'viewer' THEN 'viewer'
          ELSE NULL
        END
      )
  )
$$;

-- ─── Enable RLS on new tables ────────────────────────────────
-- (existing tables already have RLS enabled)

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- ─── Organizations ────────────────────────────────────────

-- Users can see orgs they belong to
CREATE POLICY "org_select" ON organizations FOR SELECT USING (
  id IN (SELECT org_id FROM org_members WHERE profile_id = auth.uid())
);

-- Only owners can update their org
CREATE POLICY "org_update" ON organizations FOR UPDATE USING (
  id = public.active_org_id() AND public.has_role('owner')
);

-- ─── Profiles ─────────────────────────────────────────────

-- Users can read their own profile
CREATE POLICY "profile_select_own" ON profiles FOR SELECT USING (
  id = auth.uid()
);

-- Users can see profiles of org members
CREATE POLICY "profile_select_org" ON profiles FOR SELECT USING (
  id IN (
    SELECT profile_id FROM org_members
    WHERE org_id = public.active_org_id()
  )
);

-- Users can update their own profile
CREATE POLICY "profile_update" ON profiles FOR UPDATE USING (
  id = auth.uid()
);

-- Insert allowed for new users (via trigger)
CREATE POLICY "profile_insert" ON profiles FOR INSERT WITH CHECK (
  id = auth.uid()
);

-- ─── Org Members ──────────────────────────────────────────

-- Members can see their org's members
CREATE POLICY "org_members_select" ON org_members FOR SELECT USING (
  org_id = public.active_org_id()
);

-- Admins+ can invite/add members
CREATE POLICY "org_members_insert" ON org_members FOR INSERT WITH CHECK (
  org_id = public.active_org_id() AND public.has_role('admin')
);

-- Admins+ can update member roles (but not change owners)
CREATE POLICY "org_members_update" ON org_members FOR UPDATE USING (
  org_id = public.active_org_id() AND public.has_role('admin')
  AND role != 'owner'
);

-- Admins+ can remove members (but not owners)
CREATE POLICY "org_members_delete" ON org_members FOR DELETE USING (
  org_id = public.active_org_id() AND public.has_role('admin')
  AND role != 'owner'
);

-- ─── PROPOSALS ────────────────────────────────────────────

CREATE POLICY "proposals_select" ON proposals FOR SELECT USING (
  org_id = public.active_org_id()
);
CREATE POLICY "proposals_insert" ON proposals FOR INSERT WITH CHECK (
  org_id = public.active_org_id() AND public.has_role('member')
);
CREATE POLICY "proposals_update" ON proposals FOR UPDATE USING (
  org_id = public.active_org_id() AND public.has_role('member')
);
CREATE POLICY "proposals_delete" ON proposals FOR DELETE USING (
  org_id = public.active_org_id() AND public.has_role('member')
);
-- Public proposal view (for /p/[slug] routes — no auth required)
CREATE POLICY "proposals_public_view" ON proposals FOR SELECT USING (
  status = 'published' AND slug IS NOT NULL
);

-- ─── CONTRACTS ────────────────────────────────────────────

CREATE POLICY "contracts_select" ON contracts FOR SELECT USING (
  org_id = public.active_org_id()
);
CREATE POLICY "contracts_insert" ON contracts FOR INSERT WITH CHECK (
  org_id = public.active_org_id() AND public.has_role('member')
);
CREATE POLICY "contracts_update" ON contracts FOR UPDATE USING (
  org_id = public.active_org_id() AND public.has_role('member')
);
CREATE POLICY "contracts_delete" ON contracts FOR DELETE USING (
  org_id = public.active_org_id() AND public.has_role('member')
);
-- Public contract view
CREATE POLICY "contracts_public_view" ON contracts FOR SELECT USING (
  status IN ('sent', 'signed', 'active', 'completed') AND slug IS NOT NULL
);

-- ─── CLIENTS ──────────────────────────────────────────────

CREATE POLICY "clients_select" ON clients FOR SELECT USING (
  org_id = public.active_org_id()
);
CREATE POLICY "clients_insert" ON clients FOR INSERT WITH CHECK (
  org_id = public.active_org_id() AND public.has_role('member')
);
CREATE POLICY "clients_update" ON clients FOR UPDATE USING (
  org_id = public.active_org_id() AND public.has_role('member')
);
CREATE POLICY "clients_delete" ON clients FOR DELETE USING (
  org_id = public.active_org_id() AND public.has_role('member')
);

-- ─── SERVICES ─────────────────────────────────────────────

CREATE POLICY "services_select" ON services FOR SELECT USING (
  org_id = public.active_org_id()
);
CREATE POLICY "services_insert" ON services FOR INSERT WITH CHECK (
  org_id = public.active_org_id() AND public.has_role('admin')
);
CREATE POLICY "services_update" ON services FOR UPDATE USING (
  org_id = public.active_org_id() AND public.has_role('admin')
);
CREATE POLICY "services_delete" ON services FOR DELETE USING (
  org_id = public.active_org_id() AND public.has_role('admin')
);

-- ─── TEMPLATES ────────────────────────────────────────────

CREATE POLICY "templates_select" ON templates FOR SELECT USING (
  org_id = public.active_org_id()
);
CREATE POLICY "templates_insert" ON templates FOR INSERT WITH CHECK (
  org_id = public.active_org_id() AND public.has_role('member')
);
CREATE POLICY "templates_update" ON templates FOR UPDATE USING (
  org_id = public.active_org_id() AND public.has_role('member')
);
CREATE POLICY "templates_delete" ON templates FOR DELETE USING (
  org_id = public.active_org_id() AND public.has_role('member')
);

-- ─── REPORTS ──────────────────────────────────────────────

CREATE POLICY "reports_select" ON reports FOR SELECT USING (
  org_id = public.active_org_id()
);
CREATE POLICY "reports_insert" ON reports FOR INSERT WITH CHECK (
  org_id = public.active_org_id() AND public.has_role('member')
);
CREATE POLICY "reports_update" ON reports FOR UPDATE USING (
  org_id = public.active_org_id() AND public.has_role('member')
);
CREATE POLICY "reports_delete" ON reports FOR DELETE USING (
  org_id = public.active_org_id() AND public.has_role('member')
);
-- Public report view
CREATE POLICY "reports_public_view" ON reports FOR SELECT USING (
  status = 'published' AND slug IS NOT NULL
);

-- ─── PAGE_VIEWS ───────────────────────────────────────────

CREATE POLICY "page_views_select" ON page_views FOR SELECT USING (
  org_id = public.active_org_id()
);
CREATE POLICY "page_views_insert" ON page_views FOR INSERT WITH CHECK (
  true  -- Public tracking endpoint, org_id set server-side
);

-- ─── SUBSCRIPTIONS ────────────────────────────────────────

CREATE POLICY "subscriptions_select" ON subscriptions FOR SELECT USING (
  org_id = public.active_org_id()
);

-- ─── INVOICES ─────────────────────────────────────────────

CREATE POLICY "invoices_select" ON invoices FOR SELECT USING (
  org_id = public.active_org_id() AND public.has_role('admin')
);

-- ─── AUDIT_LOG ────────────────────────────────────────────

CREATE POLICY "audit_log_select" ON audit_log FOR SELECT USING (
  org_id = public.active_org_id() AND public.has_role('admin')
);
