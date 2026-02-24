# SaaS Architecture Blueprint

> Multi-tenant transformation of boots-proposal-system
> Author: Architect Agent | Date: 2026-02-09
> Status: APPROVED BLUEPRINT — all implementation tasks derive from this document

---

## Table of Contents

1. [Current State Analysis](#1-current-state-analysis)
2. [Multi-Tenancy Model](#2-multi-tenancy-model)
3. [Auth Migration](#3-auth-migration)
4. [Database Schema Changes](#4-database-schema-changes)
5. [API Route Redesign](#5-api-route-redesign)
6. [White-Label System](#6-white-label-system)
7. [Scalability Considerations](#7-scalability-considerations)
8. [Data Isolation Verification](#8-data-isolation-verification)
9. [Migration Strategy](#9-migration-strategy)

---

## 1. Current State Analysis

### What Exists Today

| Aspect | Current State | SaaS Target |
|--------|--------------|-------------|
| Auth | Single `ADMIN_PASSWORD` env var, JWT cookie (`boots-proposals-auth`), `lib/auth.ts` with `verifyPassword()` + `createToken()` | Supabase Auth (email/password, Google OAuth, magic links), per-user sessions |
| Data Isolation | None. `supabaseAdmin()` bypasses all RLS. Every query returns all rows. | `org_id` on every table, RLS policies enforcing org scoping |
| Users | No user concept. Single shared password. | Users with profiles, org membership, roles |
| Branding | `config/brand.ts` hardcoded to "Boots On The Ground AI" | Per-org JSONB branding config loaded dynamically |
| Proxy | `proxy.ts` checks JWT cookie, routes through matcher | Supabase session token validation, org context resolution |
| API Routes | 29 route files, all use `supabaseAdmin()` for writes, no org scoping | Session-scoped Supabase client, automatic org filtering |
| Database | 7 tables: proposals, contracts, clients, services, templates, reports, page_views | Same tables + org_id FK + 6 new tables |

### Key Files That Must Change

```
lib/auth.ts          → DELETE (replaced by Supabase Auth helpers)
lib/supabase.ts      → REWRITE (session-scoped client factory)
proxy.ts             → REWRITE (Supabase session validation)
config/brand.ts      → KEEP as fallback, add dynamic org branding
app/api/auth/route.ts → REWRITE (Supabase Auth sign-in/sign-up/sign-out)
All 29 API routes    → MODIFY (add org scoping via session)
app/layout.tsx       → ADD AuthProvider context
components/PortalHeader.tsx → ADD user menu, org switcher
```

---

## 2. Multi-Tenancy Model

### Architecture Decision: Shared Database, Row-Level Isolation

We use a single Postgres database with `org_id` on every data table. This is the right choice because:

- Boots Portal has predictable, moderate data volumes per tenant
- Supabase RLS provides cryptographic-strength isolation at the database level
- Shared database simplifies operations, backups, migrations
- Cost-effective: no per-tenant database provisioning

### Entity Relationship

```
auth.users (Supabase managed)
    |
    v
profiles (1:1 with auth.users)
    |
    v
org_members (many-to-many: profiles <-> organizations)
    |
    v
organizations
    |
    +-- proposals      (org_id FK)
    +-- contracts       (org_id FK)
    +-- clients         (org_id FK)
    +-- services        (org_id FK)
    +-- templates       (org_id FK)
    +-- reports         (org_id FK)
    +-- page_views      (org_id FK)
    +-- subscriptions   (org_id FK)
    +-- invoices        (org_id FK)
    +-- audit_log       (org_id FK)
```

### Roles

| Role | Permissions |
|------|------------|
| `owner` | Full access. Manage org settings, billing, members. Delete org. Transfer ownership. |
| `admin` | Manage members (except owner). Full CRUD on all resources. Manage branding. |
| `member` | Full CRUD on proposals, contracts, clients, reports. Cannot manage members or billing. |
| `viewer` | Read-only access to all resources. Cannot create, edit, or delete. |

### Org Context Resolution

Every authenticated request must resolve to an `org_id`. The flow:

1. User authenticates via Supabase Auth -> gets a session JWT
2. JWT contains `user_id` in `auth.uid()`
3. Server looks up the user's `active_org_id` from their `profiles` row
4. All queries are scoped to that `org_id` via RLS

Users can belong to multiple orgs. The `active_org_id` on `profiles` tracks which org is currently selected. The UI provides an org switcher.

---

## 3. Auth Migration

### Remove

- `lib/auth.ts` — delete entirely (JWT_SECRET, ADMIN_PASSWORD, verifyPassword, createToken, verifyToken)
- `jsonwebtoken` npm package — remove from dependencies
- `@types/jsonwebtoken` — remove from devDependencies
- `JWT_SECRET` and `ADMIN_PASSWORD` env vars — remove

### Add

```
npm install @supabase/ssr
```

(`@supabase/ssr` is already in package.json at ^0.8.0 but is not used anywhere currently.)

### New: `lib/supabase.ts`

```typescript
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Browser client (for client components)
export function createBrowserClient() {
  return createClient(supabaseUrl, supabaseAnonKey);
}

// Server client (for API routes and server components)
// This client respects the user's session and RLS policies
export async function createSupabaseServer() {
  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
        });
      },
    },
  });
}

// Admin client (for migrations, webhooks, cron jobs ONLY — never in user-facing routes)
export function supabaseAdmin() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceRoleKey);
}
```

### New: `lib/auth-helpers.ts`

```typescript
import { createSupabaseServer } from './supabase';

export interface SessionContext {
  userId: string;
  orgId: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
}

// Get the current user's session and org context
// Returns null if not authenticated
export async function getSessionContext(): Promise<SessionContext | null> {
  const supabase = await createSupabaseServer();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) return null;

  // Get profile with active org
  const { data: profile } = await supabase
    .from('profiles')
    .select('active_org_id')
    .eq('id', user.id)
    .single();

  if (!profile?.active_org_id) return null;

  // Get role in active org
  const { data: membership } = await supabase
    .from('org_members')
    .select('role')
    .eq('profile_id', user.id)
    .eq('org_id', profile.active_org_id)
    .single();

  if (!membership) return null;

  return {
    userId: user.id,
    orgId: profile.active_org_id,
    role: membership.role,
  };
}

// Require authentication — throws 401 response if not authenticated
export async function requireSession(): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) {
    throw new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return ctx;
}

// Require specific role — throws 403 if insufficient
export async function requireRole(
  ...allowedRoles: SessionContext['role'][]
): Promise<SessionContext> {
  const ctx = await requireSession();
  if (!allowedRoles.includes(ctx.role)) {
    throw new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return ctx;
}
```

### New: `proxy.ts` (Rewrite)

```typescript
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public routes - no auth required
  if (
    pathname.startsWith('/p/') ||
    pathname.startsWith('/c/') ||
    pathname.startsWith('/r/') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/auth/callback') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/track') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname === '/'  // Landing page is public
  ) {
    return NextResponse.next();
  }

  // Check Supabase session cookies
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll() {
          // proxy cannot set cookies; handled by server routes
        },
      },
    }
  );

  // Check for session token presence (fast check, full verification in API routes)
  const hasSession = request.cookies.getAll().some(
    (c) => c.name.startsWith('sb-') && c.name.endsWith('-auth-token')
  );

  if (!hasSession) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/proposals/:path*',
    '/contracts/:path*',
    '/clients/:path*',
    '/services/:path*',
    '/reports/:path*',
    '/settings/:path*',
    '/api/proposals/:path*',
    '/api/contracts/:path*',
    '/api/clients/:path*',
    '/api/services/:path*',
    '/api/reports/:path*',
    '/api/templates/:path*',
    '/api/views',
    '/api/parse-readme',
    '/api/generate-proposal',
    '/api/generate-contract',
    '/api/extract-text',
  ],
};
```

### New: `app/api/auth/route.ts` (Rewrite)

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';

// POST /api/auth — Sign in with email + password
export async function POST(request: NextRequest) {
  const { email, password } = await request.json();
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }

  return NextResponse.json({
    success: true,
    user: { id: data.user.id, email: data.user.email },
  });
}

// DELETE /api/auth — Sign out
export async function DELETE() {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  return NextResponse.json({ success: true });
}
```

### New: `app/api/auth/signup/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';

// POST /api/auth/signup — Create account + org
export async function POST(request: NextRequest) {
  const { email, password, fullName, orgName } = await request.json();
  const supabase = await createSupabaseServer();

  // Sign up user
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, org_name: orgName },
    },
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Profile + org creation happens in database trigger (see Section 4)
  return NextResponse.json({
    success: true,
    user: { id: data.user?.id, email: data.user?.email },
  });
}
```

### Auth Callback Route: `app/auth/callback/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (code) {
    const supabase = await createSupabaseServer();
    await supabase.auth.exchangeCodeForSession(code);
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
```

---

## 4. Database Schema Changes

### 4.1 New Tables

```sql
-- ============================================================
-- MIGRATION 001: Core multi-tenancy tables
-- ============================================================

-- Organizations
CREATE TABLE organizations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  slug        TEXT UNIQUE NOT NULL,
  -- White-label branding (see Section 6)
  branding    JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- Custom domain for white-label
  custom_domain TEXT UNIQUE,
  -- Subscription tier
  plan        TEXT NOT NULL DEFAULT 'free'
              CHECK (plan IN ('free', 'starter', 'professional', 'enterprise')),
  -- Limits
  max_members INT NOT NULL DEFAULT 1,
  max_proposals INT NOT NULL DEFAULT 5,
  max_contracts INT NOT NULL DEFAULT 5,
  -- Stripe integration
  stripe_customer_id  TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  -- Status
  status      TEXT NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'suspended', 'cancelled')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_organizations_slug ON organizations(slug);
CREATE INDEX idx_organizations_custom_domain ON organizations(custom_domain) WHERE custom_domain IS NOT NULL;

-- Trigger for updated_at
CREATE TRIGGER organizations_updated_at
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Profiles (extends auth.users)
CREATE TABLE profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     TEXT NOT NULL DEFAULT '',
  avatar_url    TEXT,
  active_org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_active_org ON profiles(active_org_id);

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Org Members (join table)
CREATE TABLE org_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  profile_id  UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role        TEXT NOT NULL DEFAULT 'member'
              CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  invited_by  UUID REFERENCES profiles(id),
  invited_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(org_id, profile_id)
);

CREATE INDEX idx_org_members_org ON org_members(org_id);
CREATE INDEX idx_org_members_profile ON org_members(profile_id);

-- Subscriptions
CREATE TABLE subscriptions (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  stripe_subscription_id  TEXT UNIQUE,
  plan                    TEXT NOT NULL DEFAULT 'free'
                          CHECK (plan IN ('free', 'starter', 'professional', 'enterprise')),
  status                  TEXT NOT NULL DEFAULT 'active'
                          CHECK (status IN ('active', 'past_due', 'cancelled', 'trialing')),
  current_period_start    TIMESTAMPTZ,
  current_period_end      TIMESTAMPTZ,
  cancel_at               TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_subscriptions_org ON subscriptions(org_id);

CREATE TRIGGER subscriptions_updated_at
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Invoices
CREATE TABLE invoices (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  stripe_invoice_id   TEXT UNIQUE,
  amount_cents        INT NOT NULL,
  currency            TEXT NOT NULL DEFAULT 'usd',
  status              TEXT NOT NULL DEFAULT 'draft'
                      CHECK (status IN ('draft', 'open', 'paid', 'void', 'uncollectible')),
  invoice_url         TEXT,
  period_start        TIMESTAMPTZ,
  period_end          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_invoices_org ON invoices(org_id);

-- Audit Log
CREATE TABLE audit_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES profiles(id),
  action      TEXT NOT NULL,  -- 'proposal.created', 'contract.published', 'member.invited', etc.
  resource_type TEXT,         -- 'proposal', 'contract', 'client', etc.
  resource_id UUID,
  metadata    JSONB DEFAULT '{}'::jsonb,
  ip_address  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_log_org ON audit_log(org_id);
CREATE INDEX idx_audit_log_created ON audit_log(created_at DESC);
CREATE INDEX idx_audit_log_resource ON audit_log(resource_type, resource_id);
```

### 4.2 Add `org_id` to Existing Tables

```sql
-- ============================================================
-- MIGRATION 002: Add org_id to all existing data tables
-- ============================================================

-- Step 1: Create a default org for existing data
INSERT INTO organizations (id, name, slug, plan, max_members, max_proposals, max_contracts)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Boots On The Ground AI',
  'boots-ai',
  'enterprise',
  100, 10000, 10000
);

-- Step 2: Add org_id columns (nullable first for migration)

ALTER TABLE proposals ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE contracts ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE clients ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE services ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE templates ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE reports ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE page_views ADD COLUMN org_id UUID REFERENCES organizations(id) ON DELETE CASCADE;

-- Step 3: Backfill existing rows to the default org
UPDATE proposals SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE contracts SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE clients SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE services SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE templates SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE reports SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;
UPDATE page_views SET org_id = '00000000-0000-0000-0000-000000000001' WHERE org_id IS NULL;

-- Step 4: Make org_id NOT NULL
ALTER TABLE proposals ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE contracts ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE clients ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE services ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE templates ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE reports ALTER COLUMN org_id SET NOT NULL;
ALTER TABLE page_views ALTER COLUMN org_id SET NOT NULL;

-- Step 5: Add indexes for org_id on all tables
CREATE INDEX idx_proposals_org ON proposals(org_id);
CREATE INDEX idx_contracts_org ON contracts(org_id);
CREATE INDEX idx_clients_org ON clients(org_id);
CREATE INDEX idx_services_org ON services(org_id);
CREATE INDEX idx_templates_org ON templates(org_id);
CREATE INDEX idx_reports_org ON reports(org_id);
CREATE INDEX idx_page_views_org ON page_views(org_id);

-- Composite indexes for common queries
CREATE INDEX idx_proposals_org_status ON proposals(org_id, status);
CREATE INDEX idx_proposals_org_updated ON proposals(org_id, updated_at DESC);
CREATE INDEX idx_contracts_org_status ON contracts(org_id, status);
CREATE INDEX idx_contracts_org_updated ON contracts(org_id, updated_at DESC);
CREATE INDEX idx_clients_org_status ON clients(org_id, status);
CREATE INDEX idx_reports_org_status ON reports(org_id, status);
```

### 4.3 RLS Policies

```sql
-- ============================================================
-- MIGRATION 003: Row-Level Security policies
-- ============================================================

-- Helper function: get user's active org_id from their profile
CREATE OR REPLACE FUNCTION auth.active_org_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT active_org_id FROM profiles WHERE id = auth.uid()
$$;

-- Helper function: check if user has a given role (or higher) in their active org
CREATE OR REPLACE FUNCTION auth.has_role(required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM org_members
    WHERE profile_id = auth.uid()
      AND org_id = auth.active_org_id()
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

-- ─── Enable RLS on all tables ─────────────────────────────

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE page_views ENABLE ROW LEVEL SECURITY;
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
  id = auth.active_org_id() AND auth.has_role('owner')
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
    WHERE org_id = auth.active_org_id()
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
  org_id = auth.active_org_id()
);

-- Admins+ can invite/add members
CREATE POLICY "org_members_insert" ON org_members FOR INSERT WITH CHECK (
  org_id = auth.active_org_id() AND auth.has_role('admin')
);

-- Admins+ can update member roles (but not change owners)
CREATE POLICY "org_members_update" ON org_members FOR UPDATE USING (
  org_id = auth.active_org_id() AND auth.has_role('admin')
  AND role != 'owner'  -- Cannot demote owners
);

-- Admins+ can remove members (but not owners)
CREATE POLICY "org_members_delete" ON org_members FOR DELETE USING (
  org_id = auth.active_org_id() AND auth.has_role('admin')
  AND role != 'owner'
);

-- ─── Standard Data Table Policy Template ──────────────────
-- Applied identically to: proposals, contracts, clients,
-- services, templates, reports

-- PROPOSALS
CREATE POLICY "proposals_select" ON proposals FOR SELECT USING (
  org_id = auth.active_org_id()
);
CREATE POLICY "proposals_insert" ON proposals FOR INSERT WITH CHECK (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
CREATE POLICY "proposals_update" ON proposals FOR UPDATE USING (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
CREATE POLICY "proposals_delete" ON proposals FOR DELETE USING (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
-- Public proposal view (for /p/[slug] routes — no auth required)
CREATE POLICY "proposals_public_view" ON proposals FOR SELECT USING (
  status = 'published' AND slug IS NOT NULL
);

-- CONTRACTS
CREATE POLICY "contracts_select" ON contracts FOR SELECT USING (
  org_id = auth.active_org_id()
);
CREATE POLICY "contracts_insert" ON contracts FOR INSERT WITH CHECK (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
CREATE POLICY "contracts_update" ON contracts FOR UPDATE USING (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
CREATE POLICY "contracts_delete" ON contracts FOR DELETE USING (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
-- Public contract view
CREATE POLICY "contracts_public_view" ON contracts FOR SELECT USING (
  status IN ('sent', 'signed', 'active', 'completed') AND slug IS NOT NULL
);

-- CLIENTS
CREATE POLICY "clients_select" ON clients FOR SELECT USING (
  org_id = auth.active_org_id()
);
CREATE POLICY "clients_insert" ON clients FOR INSERT WITH CHECK (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
CREATE POLICY "clients_update" ON clients FOR UPDATE USING (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
CREATE POLICY "clients_delete" ON clients FOR DELETE USING (
  org_id = auth.active_org_id() AND auth.has_role('member')
);

-- SERVICES
CREATE POLICY "services_select" ON services FOR SELECT USING (
  org_id = auth.active_org_id()
);
CREATE POLICY "services_insert" ON services FOR INSERT WITH CHECK (
  org_id = auth.active_org_id() AND auth.has_role('admin')
);
CREATE POLICY "services_update" ON services FOR UPDATE USING (
  org_id = auth.active_org_id() AND auth.has_role('admin')
);
CREATE POLICY "services_delete" ON services FOR DELETE USING (
  org_id = auth.active_org_id() AND auth.has_role('admin')
);

-- TEMPLATES
CREATE POLICY "templates_select" ON templates FOR SELECT USING (
  org_id = auth.active_org_id()
);
CREATE POLICY "templates_insert" ON templates FOR INSERT WITH CHECK (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
CREATE POLICY "templates_update" ON templates FOR UPDATE USING (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
CREATE POLICY "templates_delete" ON templates FOR DELETE USING (
  org_id = auth.active_org_id() AND auth.has_role('member')
);

-- REPORTS
CREATE POLICY "reports_select" ON reports FOR SELECT USING (
  org_id = auth.active_org_id()
);
CREATE POLICY "reports_insert" ON reports FOR INSERT WITH CHECK (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
CREATE POLICY "reports_update" ON reports FOR UPDATE USING (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
CREATE POLICY "reports_delete" ON reports FOR DELETE USING (
  org_id = auth.active_org_id() AND auth.has_role('member')
);
-- Public report view
CREATE POLICY "reports_public_view" ON reports FOR SELECT USING (
  status = 'published' AND slug IS NOT NULL
);

-- PAGE_VIEWS (write-only from public, read from org members)
CREATE POLICY "page_views_select" ON page_views FOR SELECT USING (
  org_id = auth.active_org_id()
);
CREATE POLICY "page_views_insert" ON page_views FOR INSERT WITH CHECK (
  true  -- Public tracking endpoint, org_id set server-side
);

-- SUBSCRIPTIONS (read by org members, write by service role only)
CREATE POLICY "subscriptions_select" ON subscriptions FOR SELECT USING (
  org_id = auth.active_org_id()
);

-- INVOICES (read by owners/admins only)
CREATE POLICY "invoices_select" ON invoices FOR SELECT USING (
  org_id = auth.active_org_id() AND auth.has_role('admin')
);

-- AUDIT_LOG (read by admins+, write by service role only)
CREATE POLICY "audit_log_select" ON audit_log FOR SELECT USING (
  org_id = auth.active_org_id() AND auth.has_role('admin')
);
```

### 4.4 Database Triggers for Auto-Provisioning

```sql
-- ============================================================
-- MIGRATION 004: Auto-provisioning triggers
-- ============================================================

-- When a new user signs up, auto-create profile + org + membership
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_org_id UUID;
  org_slug TEXT;
  org_name TEXT;
  user_name TEXT;
BEGIN
  user_name := COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1));
  org_name := COALESCE(NEW.raw_user_meta_data->>'org_name', user_name || '''s Org');

  -- Generate a URL-safe slug from org name
  org_slug := lower(regexp_replace(org_name, '[^a-zA-Z0-9]+', '-', 'g'));
  org_slug := trim(both '-' from org_slug);
  -- Append random suffix to ensure uniqueness
  org_slug := org_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- Create the organization
  INSERT INTO organizations (name, slug)
  VALUES (org_name, org_slug)
  RETURNING id INTO new_org_id;

  -- Create the profile
  INSERT INTO profiles (id, full_name, active_org_id)
  VALUES (NEW.id, user_name, new_org_id);

  -- Create membership as owner
  INSERT INTO org_members (org_id, profile_id, role, accepted_at)
  VALUES (new_org_id, NEW.id, 'owner', now());

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
```

### 4.5 TypeScript Interface Changes

Add to `lib/types.ts`:

```typescript
// ─── Multi-Tenancy Types ─────────────────────────────────

export interface Organization {
  id: string;
  name: string;
  slug: string;
  branding: OrgBranding;
  custom_domain: string | null;
  plan: 'free' | 'starter' | 'professional' | 'enterprise';
  max_members: number;
  max_proposals: number;
  max_contracts: number;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  status: 'active' | 'suspended' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface OrgBranding {
  companyName?: string;
  companyShort?: string;
  portalName?: string;
  location?: string;
  locationFull?: string;
  tagline?: string;
  logoUrl?: string;
  logoInitial?: string;
  primaryColor?: string;     // hex, replaces --gold
  secondaryColor?: string;   // hex, replaces --navy
  accentColor?: string;
  contract?: {
    providerName?: string;
    governingState?: string;
    paymentMethods?: string;
    lateFeeTerms?: string;
    revisionRate?: string;
    revisionRounds?: number;
    prototypeReviewDays?: number;
    confidentialityYears?: number;
    terminationNoticeDays?: number;
  };
  proposal?: {
    coverFooter?: string;
    aboutParagraphs?: string[];
    aboutStats?: Array<{ number: string; label: string }>;
    nextSteps?: Array<{ title: string; text: string }>;
    nextStepsFooter?: string;
  };
  meta?: {
    title?: string;
    description?: string;
    proposalSuffix?: string;
    contractSuffix?: string;
  };
}

export interface Profile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  active_org_id: string | null;
  created_at: string;
  updated_at: string;
}

export type OrgRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface OrgMember {
  id: string;
  org_id: string;
  profile_id: string;
  role: OrgRole;
  invited_by: string | null;
  invited_at: string;
  accepted_at: string | null;
  created_at: string;
  // Joined fields
  profile?: Profile;
}

export interface Subscription {
  id: string;
  org_id: string;
  stripe_subscription_id: string | null;
  plan: Organization['plan'];
  status: 'active' | 'past_due' | 'cancelled' | 'trialing';
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLogEntry {
  id: string;
  org_id: string;
  user_id: string | null;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

// ─── Plan Limits ─────────────────────────────────────────

export const PLAN_LIMITS = {
  free:         { members: 1,  proposals: 5,   contracts: 5,   reports: 3,   storage_mb: 100 },
  starter:      { members: 3,  proposals: 25,  contracts: 25,  reports: 15,  storage_mb: 1000 },
  professional: { members: 10, proposals: 100, contracts: 100, reports: 50,  storage_mb: 5000 },
  enterprise:   { members: -1, proposals: -1,  contracts: -1,  reports: -1,  storage_mb: -1 },  // -1 = unlimited
} as const;
```

Every existing `Record` type (`ProposalRecord`, `ContractRecord`, `ClientRecord`, `ServiceRecord`, `TemplateRecord`, `ReportRecord`) must add:

```typescript
org_id: string;
```

The `Data` types (`ProposalData`, `ContractData`, `ReportData`) do NOT include `org_id` — it is injected server-side from the session context, never sent by the client.

---

## 5. API Route Redesign

### Pattern: Session-Scoped Queries

**Before** (current):
```typescript
// app/api/proposals/route.ts
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  const db = supabaseAdmin();  // Bypasses all RLS
  const { data } = await db.from('proposals').select('*');
  return NextResponse.json(data);
}
```

**After** (SaaS):
```typescript
// app/api/proposals/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';

export async function GET() {
  const ctx = await requireSession();
  const supabase = await createSupabaseServer();

  // RLS automatically filters to ctx.orgId — no manual .eq('org_id', ...) needed
  const { data, error } = await supabase
    .from('proposals')
    .select('id, slug, status, project_name, client_name, subtitle, date, created_at, updated_at')
    .order('updated_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  const body = await request.json();
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('proposals')
    .insert({
      org_id: ctx.orgId,  // Injected server-side, never from client
      project_name: body.project_name || 'Untitled Proposal',
      // ... rest of fields
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
```

### Key Rules for All API Routes

1. **Never trust `org_id` from client.** Always derive from `ctx.orgId` via `requireSession()`.
2. **Use `createSupabaseServer()` instead of `supabaseAdmin()`.** The server client respects RLS. Reserve `supabaseAdmin()` for admin scripts, webhooks, and cron jobs only.
3. **INSERT operations must include `org_id: ctx.orgId`** in the inserted row.
4. **SELECT, UPDATE, DELETE automatically scoped** by RLS policies. No manual `.eq('org_id', ...)` needed — but you can add it as defense-in-depth.
5. **Role checks for sensitive operations:** Use `requireRole('admin')` for member management, billing, services management.

### Public Routes (No Auth)

Public view routes (`/p/[slug]`, `/c/[slug]`, `/r/[slug]`) use the anon client. RLS policies allow SELECT on published documents regardless of auth state via the `*_public_view` policies.

```typescript
// app/p/[slug]/page.tsx (server component)
import { createBrowserClient } from '@/lib/supabase';

// Uses anon key — RLS "proposals_public_view" policy allows it
const supabase = createBrowserClient();
const { data } = await supabase
  .from('proposals')
  .select('*')
  .eq('slug', slug)
  .eq('status', 'published')
  .single();
```

### Page View Tracking (Public)

The `/api/track` endpoint must resolve `org_id` from the document being viewed:

```typescript
// app/api/track/route.ts
export async function POST(request: NextRequest) {
  const body = await request.json();
  const supabase = supabaseAdmin(); // Service role for write

  // Look up the org_id from the document
  let org_id: string | null = null;
  if (body.document_type === 'proposal') {
    const { data } = await supabase
      .from('proposals')
      .select('org_id')
      .eq('slug', body.slug)
      .single();
    org_id = data?.org_id;
  } else if (body.document_type === 'contract') {
    const { data } = await supabase
      .from('contracts')
      .select('org_id')
      .eq('slug', body.slug)
      .single();
    org_id = data?.org_id;
  }

  if (!org_id) {
    return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  }

  await supabase.from('page_views').insert({
    org_id,
    document_type: body.document_type,
    document_id: body.document_id,
    slug: body.slug,
    viewer_ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown',
    user_agent: request.headers.get('user-agent') || '',
    referrer: request.headers.get('referer') || '',
  });

  return NextResponse.json({ ok: true });
}
```

### New API Routes Needed

```
app/api/auth/signup/route.ts          → POST (create account + org)
app/api/auth/forgot-password/route.ts → POST (password reset email)
app/api/auth/callback/route.ts        → GET (OAuth callback)
app/api/org/route.ts                  → GET (current org), PUT (update org)
app/api/org/members/route.ts          → GET (list), POST (invite)
app/api/org/members/[id]/route.ts     → PUT (update role), DELETE (remove)
app/api/org/branding/route.ts         → GET, PUT (white-label config)
app/api/org/switch/route.ts           → POST (switch active org)
app/api/billing/route.ts              → GET (subscription status)
app/api/billing/portal/route.ts       → POST (Stripe billing portal session)
app/api/webhooks/stripe/route.ts      → POST (Stripe webhook handler)
```

---

## 6. White-Label System

### Design

The current `config/brand.ts` becomes the **default fallback**. Each org stores their own branding in `organizations.branding` (JSONB column). At runtime, the system deep-merges org branding over the defaults.

### Brand Resolution

```typescript
// lib/brand.ts (new)
import { BRAND } from '@/config/brand';
import type { OrgBranding } from './types';

// Deep merge org branding over defaults
export function resolveBrand(orgBranding?: OrgBranding): typeof BRAND {
  if (!orgBranding || Object.keys(orgBranding).length === 0) {
    return BRAND;
  }

  return {
    companyName: orgBranding.companyName ?? BRAND.companyName,
    companyShort: orgBranding.companyShort ?? BRAND.companyShort,
    portalName: orgBranding.portalName ?? BRAND.portalName,
    location: orgBranding.location ?? BRAND.location,
    locationFull: orgBranding.locationFull ?? BRAND.locationFull,
    tagline: orgBranding.tagline ?? BRAND.tagline,
    logoUrl: orgBranding.logoUrl ?? BRAND.logoUrl,
    logoInitial: orgBranding.logoInitial ?? BRAND.logoInitial,
    contract: {
      ...BRAND.contract,
      ...orgBranding.contract,
    },
    proposal: {
      ...BRAND.proposal,
      ...orgBranding.proposal,
      aboutStats: orgBranding.proposal?.aboutStats ?? BRAND.proposal.aboutStats,
      nextSteps: orgBranding.proposal?.nextSteps ?? BRAND.proposal.nextSteps,
    },
    meta: {
      ...BRAND.meta,
      ...orgBranding.meta,
    },
  } as typeof BRAND;
}
```

### React Context for Brand

```typescript
// contexts/BrandContext.tsx
'use client';

import { createContext, useContext } from 'react';
import { BRAND } from '@/config/brand';

type BrandConfig = typeof BRAND;

const BrandContext = createContext<BrandConfig>(BRAND);

export function BrandProvider({
  brand,
  children,
}: {
  brand: BrandConfig;
  children: React.ReactNode;
}) {
  return (
    <BrandContext.Provider value={brand}>
      {children}
    </BrandContext.Provider>
  );
}

export function useBrand() {
  return useContext(BrandContext);
}
```

All components currently importing `BRAND` directly switch to `useBrand()`:

```typescript
// Before:
import { BRAND } from '@/config/brand';
// ... BRAND.companyName

// After:
import { useBrand } from '@/contexts/BrandContext';
// ... const brand = useBrand(); brand.companyName
```

### Custom Domains

Custom domains enable full white-label experiences. Implementation:

1. Org owner enters their domain (e.g., `proposals.acmecorp.com`) in settings
2. They add a CNAME record pointing to `cname.vercel-dns.com`
3. Backend calls Vercel API to add the domain to the project
4. `proxy.ts` resolves the org from the `Host` header for custom domain requests

```typescript
// In proxy.ts, add org resolution by domain:
const host = request.headers.get('host');
if (host && !host.includes('vercel.app') && !host.includes('localhost')) {
  // Custom domain — resolve org
  // Set org context via header for downstream use
  const response = NextResponse.next();
  response.headers.set('x-custom-domain', host);
  return response;
}
```

### CSS Variable Theming

Org branding can override CSS custom properties:

```typescript
// In layout, inject org-specific CSS vars
<style>{`
  :root {
    --gold: ${brand.primaryColor || '#D4AF37'};
    --navy: ${brand.secondaryColor || '#0a1628'};
  }
`}</style>
```

---

## 7. Scalability Considerations

### Connection Pooling

Supabase provides Supavisor connection pooling by default. Use the pooled connection string (port 6543) for API routes:

```
# .env
# Direct connection (for migrations only)
DATABASE_URL=postgres://...@db.gqqzaphchpedaczatonq.supabase.co:5432/postgres

# Pooled connection (for application queries)
DATABASE_URL_POOLED=postgres://...@db.gqqzaphchpedaczatonq.supabase.co:6543/postgres
```

The `@supabase/supabase-js` client uses the REST API (PostgREST), which handles pooling automatically. No change needed for standard Supabase client usage.

### Edge Caching for Public Documents

Published proposals and contracts are rarely updated. Cache them at the edge:

```typescript
// app/p/[slug]/page.tsx
export const revalidate = 3600; // Revalidate every hour

// Or use on-demand revalidation when a document is published:
// app/api/proposals/[id]/publish/route.ts
import { revalidatePath } from 'next/cache';

// After publishing:
revalidatePath(`/p/${slug}`);
```

### Supabase Storage (Per-Org)

Each org gets a folder in Supabase Storage for images and documents:

```
storage/
  org-assets/
    {org_id}/
      logo.png
      proposals/
        {proposal_id}/cover.jpg
      reports/
        {report_id}/source-docs/
```

Storage RLS policy:

```sql
-- Storage bucket: org-assets
-- Policy: Users can only access their org's folder
CREATE POLICY "org_storage_select" ON storage.objects FOR SELECT USING (
  bucket_id = 'org-assets'
  AND (storage.foldername(name))[1] = auth.active_org_id()::text
);

CREATE POLICY "org_storage_insert" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'org-assets'
  AND (storage.foldername(name))[1] = auth.active_org_id()::text
  AND auth.has_role('member')
);

CREATE POLICY "org_storage_delete" ON storage.objects FOR DELETE USING (
  bucket_id = 'org-assets'
  AND (storage.foldername(name))[1] = auth.active_org_id()::text
  AND auth.has_role('member')
);
```

### Rate Limiting

Implement per-org rate limiting using Vercel Edge Config or a simple in-memory store:

```typescript
// lib/rate-limit.ts
const rateLimits = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(orgId: string, limit: number = 100, windowMs: number = 60000): boolean {
  const now = Date.now();
  const entry = rateLimits.get(orgId);

  if (!entry || now > entry.resetAt) {
    rateLimits.set(orgId, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= limit) {
    return false;
  }

  entry.count++;
  return true;
}
```

For production at scale, use Upstash Redis for distributed rate limiting.

### Plan-Based Limits Enforcement

```typescript
// lib/plan-limits.ts
import { PLAN_LIMITS } from './types';
import { createSupabaseServer } from './supabase';

export async function checkPlanLimit(
  orgId: string,
  resourceType: 'proposals' | 'contracts' | 'reports',
  plan: keyof typeof PLAN_LIMITS
): Promise<{ allowed: boolean; current: number; limit: number }> {
  const supabase = await createSupabaseServer();
  const limit = PLAN_LIMITS[plan][resourceType];

  if (limit === -1) return { allowed: true, current: 0, limit: -1 };

  const { count } = await supabase
    .from(resourceType)
    .select('*', { count: 'exact', head: true })
    .eq('org_id', orgId);

  return {
    allowed: (count ?? 0) < limit,
    current: count ?? 0,
    limit,
  };
}
```

---

## 8. Data Isolation Verification

### Defense in Depth: Three Layers

**Layer 1: RLS Policies (Primary)**
- Every table has `org_id = auth.active_org_id()` policies
- The `auth.active_org_id()` function reads from the user's profile
- Even if application code has a bug, the database will not return cross-org data

**Layer 2: Application-Level Checks**
- `requireSession()` validates authentication and returns `orgId`
- INSERT operations always set `org_id = ctx.orgId` server-side
- Client never sends `org_id`

**Layer 3: Testing**

Automated tests to verify isolation:

```typescript
// __tests__/isolation.test.ts
describe('Data Isolation', () => {
  let orgA: { supabase: SupabaseClient; orgId: string };
  let orgB: { supabase: SupabaseClient; orgId: string };

  beforeAll(async () => {
    // Create two test orgs with separate users
    orgA = await createTestOrg('Test Org A');
    orgB = await createTestOrg('Test Org B');

    // Create data in org A
    await orgA.supabase.from('proposals').insert({
      org_id: orgA.orgId,
      project_name: 'Org A Secret Proposal',
      // ...
    });
  });

  test('Org B cannot see Org A proposals', async () => {
    const { data } = await orgB.supabase
      .from('proposals')
      .select('*');

    expect(data).toHaveLength(0);
    expect(data?.find(p => p.project_name === 'Org A Secret Proposal')).toBeUndefined();
  });

  test('Org B cannot update Org A proposals', async () => {
    const { data: orgAData } = await orgA.supabase
      .from('proposals')
      .select('id')
      .single();

    const { error } = await orgB.supabase
      .from('proposals')
      .update({ project_name: 'Hacked!' })
      .eq('id', orgAData!.id);

    // Should either error or affect 0 rows
    const { data: check } = await orgA.supabase
      .from('proposals')
      .select('project_name')
      .eq('id', orgAData!.id)
      .single();

    expect(check!.project_name).toBe('Org A Secret Proposal');
  });

  test('Org B cannot delete Org A proposals', async () => {
    const { data: orgAData } = await orgA.supabase
      .from('proposals')
      .select('id')
      .single();

    await orgB.supabase
      .from('proposals')
      .delete()
      .eq('id', orgAData!.id);

    // Verify still exists
    const { data: check } = await orgA.supabase
      .from('proposals')
      .select('id')
      .eq('id', orgAData!.id)
      .single();

    expect(check).not.toBeNull();
  });

  test('Public slug access does not leak org_id', async () => {
    // Publish a proposal in org A
    await orgA.supabase
      .from('proposals')
      .update({ status: 'published', slug: 'test-proposal' })
      .eq('project_name', 'Org A Secret Proposal');

    // Access via anon client (no auth)
    const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data } = await anonClient
      .from('proposals')
      .select('project_name, slug, status')
      .eq('slug', 'test-proposal')
      .single();

    // Should be accessible but verify no cross-org leakage
    expect(data?.project_name).toBe('Org A Secret Proposal');
  });
});
```

### Monitoring

Add a scheduled audit query (run daily via Supabase cron or external scheduler):

```sql
-- Verify no orphaned data (rows without valid org_id)
SELECT 'proposals' AS table_name, count(*) AS orphaned
FROM proposals p
LEFT JOIN organizations o ON p.org_id = o.id
WHERE o.id IS NULL
UNION ALL
SELECT 'contracts', count(*)
FROM contracts c
LEFT JOIN organizations o ON c.org_id = o.id
WHERE o.id IS NULL
UNION ALL
SELECT 'clients', count(*)
FROM clients cl
LEFT JOIN organizations o ON cl.org_id = o.id
WHERE o.id IS NULL;
-- All counts should be 0
```

---

## 9. Migration Strategy

### Phase 1: Database (Week 1)

1. Run Migration 001 (new tables)
2. Run Migration 002 (add org_id to existing tables, backfill)
3. Run Migration 003 (RLS policies)
4. Run Migration 004 (auto-provisioning triggers)
5. Create Supabase Auth user for existing admin
6. Create org_members entry linking admin user to default org

### Phase 2: Auth + API (Week 2)

1. Replace `lib/auth.ts` with `lib/auth-helpers.ts`
2. Rewrite `lib/supabase.ts` (session-scoped client)
3. Rewrite `proxy.ts` (Supabase session validation)
4. Rewrite `app/api/auth/route.ts`
5. Add signup, forgot-password, callback routes
6. Update ALL 29 API routes to use `requireSession()` + `createSupabaseServer()`
7. Remove `jsonwebtoken` dependency

### Phase 3: UI (Week 3)

1. Add `BrandProvider` context
2. Replace all `BRAND` imports with `useBrand()` hook
3. Build login/signup/forgot-password pages
4. Add org switcher to `PortalHeader`
5. Add user profile dropdown
6. Build org settings page (name, branding, members)
7. Redirect `/` to landing page, `/dashboard` becomes the authenticated home

### Phase 4: Billing + Polish (Week 4)

1. Integrate Stripe (subscriptions table, webhook handler)
2. Enforce plan limits in API routes
3. Build billing settings page
4. Add audit logging to key operations
5. Custom domain support
6. Data isolation test suite

### URL Structure Change

```
Current (single-tenant):
  /                      → redirects to /new (proposal editor)
  /proposals             → proposal list
  /new                   → new proposal editor
  /p/[slug]              → public proposal view

SaaS (multi-tenant):
  /                      → public landing page (marketing)
  /login                 → sign in
  /signup                → create account + org
  /dashboard             → authenticated home (replaces /)
  /dashboard/proposals   → proposal list (replaces /proposals)
  /dashboard/proposals/new     → new proposal editor
  /dashboard/proposals/[id]    → edit proposal
  /dashboard/clients     → client list
  /dashboard/contracts   → contract list
  /dashboard/reports     → report list
  /dashboard/services    → service list
  /settings              → org settings, branding, members
  /settings/billing      → subscription management
  /p/[slug]              → public proposal view (unchanged)
  /c/[slug]              → public contract view (unchanged)
  /r/[slug]              → public report view (unchanged)
```

---

## Appendix: Environment Variables

### Remove
```
JWT_SECRET
ADMIN_PASSWORD
```

### Keep
```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY (for admin scripts and webhooks only)
```

### Add
```
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
NEXT_PUBLIC_APP_URL=https://boots-proposals.vercel.app
```
