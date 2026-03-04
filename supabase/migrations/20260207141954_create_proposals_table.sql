-- =============================================================================
-- Boots Proposal System — Baseline Migration
-- Generated from production schema on 2026-03-04
-- This single file replaces all 28 prior migration files.
-- =============================================================================

-- --------------------------------------------------------
-- 0. Extensions (pgvector must be enabled before we reference vector types)
-- --------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "extensions";

-- --------------------------------------------------------
-- 1. Custom Types / Enums
-- --------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.event_type AS ENUM (
    'user_signed_up',
    'org_created',
    'client_created',
    'error_app',
    'error_db'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- --------------------------------------------------------
-- 2. Helper Functions (referenced by tables/triggers/policies)
-- --------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_clients_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.active_org_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN (SELECT active_org_id FROM profiles WHERE id = auth.uid());
END;
$function$;

CREATE OR REPLACE FUNCTION public.has_role(required_role text)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM org_members
    WHERE profile_id = auth.uid()
      AND org_id = public.active_org_id()
      AND role IN (
        CASE required_role WHEN 'viewer' THEN 'owner' WHEN 'member' THEN 'owner' WHEN 'admin' THEN 'owner' WHEN 'owner' THEN 'owner' END,
        CASE required_role WHEN 'viewer' THEN 'admin' WHEN 'member' THEN 'admin' WHEN 'admin' THEN 'admin' ELSE NULL END,
        CASE required_role WHEN 'viewer' THEN 'member' WHEN 'member' THEN 'member' ELSE NULL END,
        CASE required_role WHEN 'viewer' THEN 'viewer' ELSE NULL END
      )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  new_org_id UUID;
  org_slug TEXT;
  org_name TEXT;
  user_name TEXT;
BEGIN
  user_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    CASE WHEN NEW.email IS NOT NULL THEN split_part(NEW.email, '@', 1) ELSE NULL END,
    'User ' || substr(NEW.id::text, 1, 8)
  );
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
$function$;

-- --------------------------------------------------------
-- 3. Tables (ordered by foreign key dependencies)
-- --------------------------------------------------------

-- organizations (root table, many tables depend on it)
CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  branding jsonb NOT NULL DEFAULT '{}'::jsonb,
  custom_domain text UNIQUE,
  plan text NOT NULL DEFAULT 'free'::text CHECK (plan = ANY (ARRAY['free','starter','professional','enterprise'])),
  max_members integer NOT NULL DEFAULT 1,
  max_proposals integer NOT NULL DEFAULT 5,
  max_contracts integer NOT NULL DEFAULT 5,
  stripe_customer_id text UNIQUE,
  stripe_subscription_id text UNIQUE,
  status text NOT NULL DEFAULT 'active'::text CHECK (status = ANY (ARRAY['active','suspended','cancelled'])),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  ai_enabled boolean NOT NULL DEFAULT true,
  completed_onboarding boolean NOT NULL DEFAULT false,
  chatbot_instructions text DEFAULT ''::text,
  is_test boolean NOT NULL DEFAULT false
);

-- profiles (references organizations, referenced by org_members/audit_log)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY,  -- matches auth.users.id, no default
  full_name text NOT NULL DEFAULT ''::text,
  avatar_url text,
  active_org_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- org_members
CREATE TABLE IF NOT EXISTS public.org_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member'::text CHECK (role = ANY (ARRAY['owner','admin','member','viewer'])),
  invited_by uuid REFERENCES public.profiles(id),
  invited_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, profile_id)
);

-- clients
CREATE TABLE IF NOT EXISTS public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  location text DEFAULT ''::text,
  email text DEFAULT ''::text,
  phone text DEFAULT ''::text,
  service_category text DEFAULT ''::text,
  notes text DEFAULT ''::text,
  status text DEFAULT 'lead'::text CHECK (status = ANY (ARRAY['active','lead','archived'])),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  website_url text
);

-- proposals
CREATE TABLE IF NOT EXISTS public.proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE,
  status text NOT NULL DEFAULT 'draft'::text CHECK (status = ANY (ARRAY['draft','published','archived'])),
  project_name text NOT NULL,
  client_name text NOT NULL DEFAULT ''::text,
  subtitle text NOT NULL DEFAULT ''::text,
  prepared_for text NOT NULL DEFAULT ''::text,
  cover_footer_text text NOT NULL DEFAULT 'Boots On The Ground AI - Aurora, IL - AI Solutions for Small Business'::text,
  date text NOT NULL DEFAULT ''::text,
  version text NOT NULL DEFAULT '1.0'::text,
  executive_summary jsonb NOT NULL DEFAULT '{"cards": [], "overview_paragraphs": []}'::jsonb,
  problem_section jsonb NOT NULL DEFAULT '{"title": "Why This Matters", "paragraphs": []}'::jsonb,
  features jsonb NOT NULL DEFAULT '{"intro": "", "items": []}'::jsonb,
  architecture jsonb NOT NULL DEFAULT '{"note": "", "rows": [], "intro": ""}'::jsonb,
  tech_stack jsonb NOT NULL DEFAULT '[]'::jsonb,
  timeline jsonb NOT NULL DEFAULT '[]'::jsonb,
  pricing jsonb NOT NULL DEFAULT '{"rows": [], "intro": "", "notes": [], "total_label": "", "total_amount": ""}'::jsonb,
  about_section jsonb NOT NULL DEFAULT '{"stats": [], "paragraphs": []}'::jsonb,
  next_steps jsonb NOT NULL DEFAULT '{"steps": [], "footer": ""}'::jsonb,
  comparison jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  images jsonb DEFAULT '{}'::jsonb,
  document_url text,
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  auto_saved_at timestamptz,
  brain_status text CHECK ((brain_status = ANY (ARRAY['queued','processing','content_generated','failed'])) OR (brain_status IS NULL)),
  requirements_context text,
  generated_by_brain boolean DEFAULT false,
  needs_human_review boolean DEFAULT false,
  deal_outcome text CHECK ((deal_outcome = ANY (ARRAY['won','lost','pending'])) OR (deal_outcome IS NULL)),
  website_url text
);

-- contracts
CREATE TABLE IF NOT EXISTS public.contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  proposal_id uuid REFERENCES public.proposals(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'Untitled Contract'::text,
  status text NOT NULL DEFAULT 'draft'::text CHECK (status = ANY (ARRAY['draft','sent','signed','active','completed','cancelled'])),
  effective_date text,
  project_name text NOT NULL DEFAULT ''::text,
  client_name text NOT NULL DEFAULT ''::text,
  provider_name text NOT NULL DEFAULT 'Boots On The Ground AI'::text,
  scope_description text NOT NULL DEFAULT ''::text,
  payment_deposit text NOT NULL DEFAULT '50%'::text,
  payment_prototype text NOT NULL DEFAULT '25%'::text,
  payment_final text NOT NULL DEFAULT '25%'::text,
  payment_methods text NOT NULL DEFAULT ''::text,
  late_fee_terms text NOT NULL DEFAULT ''::text,
  ip_option text NOT NULL DEFAULT 'A'::text CHECK (ip_option = ANY (ARRAY['A','B','C'])),
  ip_details text NOT NULL DEFAULT ''::text,
  revision_rounds integer NOT NULL DEFAULT 2,
  revision_rate text NOT NULL DEFAULT '$150/hour'::text,
  timeline_days text NOT NULL DEFAULT ''::text,
  prototype_review_days integer NOT NULL DEFAULT 5,
  maintenance_tier text NOT NULL DEFAULT 'none'::text CHECK (maintenance_tier = ANY (ARRAY['none','basic','standard','premium'])),
  maintenance_rate text NOT NULL DEFAULT ''::text,
  confidentiality_years integer NOT NULL DEFAULT 2,
  termination_notice_days integer NOT NULL DEFAULT 14,
  governing_state text NOT NULL DEFAULT 'Illinois'::text,
  total_value text NOT NULL DEFAULT ''::text,
  notes text NOT NULL DEFAULT ''::text,
  signed_date text,
  slug text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  scope_deliverables jsonb NOT NULL DEFAULT '[]'::jsonb,
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE
);

-- reports
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE,
  status text NOT NULL DEFAULT 'draft'::text CHECK (status = ANY (ARRAY['draft','published','archived'])),
  title text NOT NULL DEFAULT 'Untitled Report'::text,
  subtitle text DEFAULT ''::text,
  client_name text DEFAULT ''::text,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  author_name text DEFAULT ''::text,
  date text DEFAULT ''::text,
  version text DEFAULT '1.0'::text,
  sections jsonb DEFAULT '[]'::jsonb,
  source_documents jsonb DEFAULT '[]'::jsonb,
  example_report_text text DEFAULT ''::text,
  example_report_filename text DEFAULT ''::text,
  notes text DEFAULT ''::text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  protocol_data jsonb,
  data_mappings jsonb DEFAULT '[]'::jsonb,
  generation_status jsonb DEFAULT '{}'::jsonb,
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE
);

-- services
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text DEFAULT ''::text,
  color text DEFAULT ''::text,
  sort_order integer DEFAULT 0,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE
);

-- templates
CREATE TABLE IF NOT EXISTS public.templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text DEFAULT ''::text,
  type text NOT NULL CHECK (type = ANY (ARRAY['proposal','contract'])),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  industry text DEFAULT ''::text,
  project_type text DEFAULT ''::text,
  sections_config jsonb DEFAULT '[]'::jsonb,
  is_system boolean DEFAULT false
);

-- page_views
CREATE TABLE IF NOT EXISTS public.page_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_type text NOT NULL CHECK (document_type = ANY (ARRAY['proposal','contract','report'])),
  document_id uuid NOT NULL,
  slug text NOT NULL,
  viewer_ip text,
  user_agent text,
  referrer text,
  viewed_at timestamptz DEFAULT now(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  duration_seconds integer DEFAULT 0,
  sections_viewed jsonb DEFAULT '[]'::jsonb,
  device_type text DEFAULT ''::text,
  country text DEFAULT ''::text
);

-- proposal_versions
CREATE TABLE IF NOT EXISTS public.proposal_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL REFERENCES public.proposals(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES public.organizations(id),
  version_number integer NOT NULL,
  data jsonb NOT NULL,
  saved_by uuid,
  save_type text NOT NULL CHECK (save_type = ANY (ARRAY['auto','manual','publish'])),
  created_at timestamptz DEFAULT now(),
  UNIQUE (proposal_id, version_number)
);

-- subscriptions
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  stripe_subscription_id text UNIQUE,
  plan text NOT NULL DEFAULT 'free'::text CHECK (plan = ANY (ARRAY['free','starter','professional','enterprise'])),
  status text NOT NULL DEFAULT 'active'::text CHECK (status = ANY (ARRAY['active','past_due','cancelled','trialing'])),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- invoices
CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  stripe_invoice_id text UNIQUE,
  amount_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'usd'::text,
  status text NOT NULL DEFAULT 'draft'::text CHECK (status = ANY (ARRAY['draft','open','paid','void','uncollectible'])),
  invoice_url text,
  period_start timestamptz,
  period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- audit_log
CREATE TABLE IF NOT EXISTS public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id),
  action text NOT NULL,
  resource_type text,
  resource_id uuid,
  metadata jsonb DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_scope text NOT NULL DEFAULT 'user'::text CHECK (actor_scope = ANY (ARRAY['user','system','worker','stripe'])),
  user_agent text,
  session_id text
);

-- jobs
CREATE TABLE IF NOT EXISTS public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  job_type text NOT NULL CHECK (job_type = ANY (ARRAY['generate_proposal','parse_readme','extract_text','generate_contract'])),
  status text NOT NULL DEFAULT 'queued'::text CHECK (status = ANY (ARRAY['queued','running','completed','failed','cancelled'])),
  payload jsonb NOT NULL,
  result jsonb,
  error text,
  estimated_tokens integer,
  actual_tokens integer,
  estimated_cost_cents integer,
  actual_cost_cents integer,
  claimed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  error_code text,
  retry_count integer DEFAULT 0,
  max_retries integer DEFAULT 0
);

-- invite_codes
CREATE TABLE IF NOT EXISTS public.invite_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  created_at timestamptz DEFAULT now(),
  used_at timestamptz,
  used_by uuid,
  expires_at timestamptz,
  notes text,
  used_by_email text
);

-- stripe_webhook_events
CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_event_id text NOT NULL UNIQUE,
  event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

-- system_settings
CREATE TABLE IF NOT EXISTS public.system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- waitlist
CREATE TABLE IF NOT EXISTS public.waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  created_at timestamptz DEFAULT now(),
  source text
);

-- client_intelligence
CREATE TABLE IF NOT EXISTS public.client_intelligence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id),
  client_id uuid REFERENCES public.clients(id),
  client_name text NOT NULL,
  psychographics jsonb DEFAULT '{}'::jsonb,
  deal_history jsonb DEFAULT '[]'::jsonb,
  embedding extensions.vector,
  updated_at timestamptz DEFAULT now(),
  UNIQUE (org_id, client_name)
);

-- org_brain
CREATE TABLE IF NOT EXISTS public.org_brain (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id),
  content_type text NOT NULL CHECK (content_type = ANY (ARRAY['service','pricing','voice','case_study','proposal_pattern','company_profile'])),
  content_text text NOT NULL,
  embedding extensions.vector,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- prospect_intelligence
CREATE TABLE IF NOT EXISTS public.prospect_intelligence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  prospect_name text NOT NULL,
  website_url text,
  profile jsonb NOT NULL DEFAULT '{}'::jsonb,
  cached_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE (org_id, prospect_name)
);

-- pipeline_runs (must be before agent_runs which references it)
CREATE TABLE IF NOT EXISTS public.pipeline_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  description text,
  current_stage integer DEFAULT 1,
  status text DEFAULT 'initiated'::text,
  stages jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- agents
CREATE TABLE IF NOT EXISTS public.agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  type text NOT NULL DEFAULT 'crew'::text,
  status text NOT NULL DEFAULT 'ready'::text,
  icon text DEFAULT '🤖'::text,
  config jsonb DEFAULT '{}'::jsonb,
  infrastructure text,
  domain text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (user_id, slug)
);

-- agent_runs
CREATE TABLE IF NOT EXISTS public.agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  agent_id uuid NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  pipeline_run_id uuid REFERENCES public.pipeline_runs(id) ON DELETE SET NULL,
  status text DEFAULT 'running'::text,
  input jsonb DEFAULT '{}'::jsonb,
  output jsonb DEFAULT '{}'::jsonb,
  error text,
  duration_ms integer,
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

-- md_files
CREATE TABLE IF NOT EXISTS public.md_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  filename text NOT NULL,
  display_name text NOT NULL,
  content text,
  file_size integer DEFAULT 0,
  tags text[] DEFAULT '{}'::text[],
  category text DEFAULT 'general'::text,
  linked_agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  storage_path text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- settings
CREATE TABLE IF NOT EXISTS public.settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  category text NOT NULL,
  key text NOT NULL,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (user_id, category, key)
);

-- cc_clients (command center)
CREATE TABLE IF NOT EXISTS public.cc_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL DEFAULT ''::text,
  email text NOT NULL DEFAULT ''::text,
  phone text NOT NULL DEFAULT ''::text,
  company text NOT NULL DEFAULT ''::text,
  product_line text NOT NULL DEFAULT 'Voice AI'::text,
  status text NOT NULL DEFAULT 'lead'::text,
  notes text NOT NULL DEFAULT ''::text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- cc_products
CREATE TABLE IF NOT EXISTS public.cc_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active'::text,
  url text NOT NULL DEFAULT ''::text,
  description text NOT NULL DEFAULT ''::text,
  notes text NOT NULL DEFAULT ''::text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- cc_playbooks
CREATE TABLE IF NOT EXISTS public.cc_playbooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL DEFAULT ''::text,
  description text NOT NULL DEFAULT ''::text,
  icon text NOT NULL DEFAULT '📘'::text,
  badge text NOT NULL DEFAULT ''::text,
  color text NOT NULL DEFAULT '#2E86AB'::text,
  storage_path text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- cc_assets
CREATE TABLE IF NOT EXISTS public.cc_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL DEFAULT ''::text,
  category text NOT NULL DEFAULT 'Documents'::text,
  storage_path text NOT NULL,
  file_type text NOT NULL DEFAULT ''::text,
  file_size bigint NOT NULL DEFAULT 0,
  notes text NOT NULL DEFAULT ''::text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  tags text NOT NULL DEFAULT '[]'::text
);

-- cc_campaigns
CREATE TABLE IF NOT EXISTS public.cc_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL DEFAULT ''::text,
  status text NOT NULL DEFAULT 'draft'::text,
  channel text NOT NULL DEFAULT 'LinkedIn'::text,
  start_date date,
  end_date date,
  notes text NOT NULL DEFAULT ''::text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- cc_brand_colors
CREATE TABLE IF NOT EXISTS public.cc_brand_colors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL DEFAULT ''::text,
  hex text NOT NULL,
  sort_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- cc_social_links
CREATE TABLE IF NOT EXISTS public.cc_social_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  url text NOT NULL,
  platform text NOT NULL DEFAULT 'Other'::text,
  notes text DEFAULT ''::text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- cc_notes
CREATE TABLE IF NOT EXISTS public.cc_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL DEFAULT ''::text,
  body text NOT NULL DEFAULT ''::text,
  color text NOT NULL DEFAULT '#2E86AB'::text,
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- cc_tasks
CREATE TABLE IF NOT EXISTS public.cc_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL DEFAULT ''::text,
  notes text NOT NULL DEFAULT ''::text,
  status text NOT NULL DEFAULT 'todo'::text,
  due_date date,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- cc_projects
CREATE TABLE IF NOT EXISTS public.cc_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL DEFAULT ''::text,
  status text NOT NULL DEFAULT 'active'::text,
  description text NOT NULL DEFAULT ''::text,
  notes text NOT NULL DEFAULT ''::text,
  color text NOT NULL DEFAULT '#2E86AB'::text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- --------------------------------------------------------
-- 3b. Functions that reference tables (must come after table creation)
-- --------------------------------------------------------

CREATE OR REPLACE FUNCTION public.claim_next_job(p_job_types text[] DEFAULT ARRAY['generate_proposal'::text, 'parse_readme'::text])
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  DECLARE v_job_id uuid;
  BEGIN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND current_setting('role', true) IS DISTINCT FROM 'service_role' THEN
      RAISE EXCEPTION 'Forbidden: only service_role may call claim_next_job()';
    END IF;
    SELECT id INTO v_job_id FROM jobs
    WHERE status = 'queued' AND job_type = ANY(p_job_types)
    ORDER BY created_at ASC LIMIT 1 FOR UPDATE SKIP LOCKED;
    IF v_job_id IS NOT NULL THEN
      UPDATE jobs SET status = 'running', claimed_at = now(), updated_at = now()
      WHERE id = v_job_id;
    END IF;
    RETURN v_job_id;
  END;
  $function$;

CREATE OR REPLACE FUNCTION public.claim_next_brain_proposal()
RETURNS SETOF proposals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  BEGIN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND current_setting('role', true) IS DISTINCT FROM 'service_role' THEN
      RAISE EXCEPTION 'Forbidden: only service_role may call claim_next_brain_proposal()';
    END IF;
    RETURN QUERY
    UPDATE proposals
    SET brain_status = 'processing'
    WHERE id = (
      SELECT id FROM proposals
      WHERE brain_status = 'queued'
      ORDER BY created_at ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    RETURNING *;
  END;
  $function$;

CREATE OR REPLACE FUNCTION public.update_deal_outcome(p_org_id uuid, p_proposal_id text, p_outcome text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
BEGIN
  UPDATE client_intelligence
  SET deal_history = (
    SELECT jsonb_agg(
      CASE WHEN (item->>'proposal_id') = p_proposal_id
        THEN jsonb_set(item, '{outcome}', to_jsonb(p_outcome))
        ELSE item
      END
    )
    FROM jsonb_array_elements(COALESCE(deal_history, '[]'::jsonb)) AS item
  ),
  updated_at = now()
  WHERE org_id = p_org_id
    AND deal_history @> jsonb_build_array(jsonb_build_object('proposal_id', p_proposal_id));
END;
$function$;

-- --------------------------------------------------------
-- 4. Materialized View: signup_daily
-- --------------------------------------------------------
CREATE MATERIALIZED VIEW IF NOT EXISTS public.signup_daily AS
 SELECT date_trunc('day'::text, created_at) AS signup_day,
    active_org_id,
    count(*) AS signups,
    array_agg(full_name ORDER BY created_at DESC) FILTER (WHERE full_name IS NOT NULL AND full_name <> ''::text) AS names
   FROM profiles p
  GROUP BY (date_trunc('day'::text, created_at)), active_org_id
  ORDER BY (date_trunc('day'::text, created_at)) DESC;

CREATE OR REPLACE FUNCTION public.refresh_signup_daily()
RETURNS void
LANGUAGE plpgsql
AS $function$
BEGIN
  REFRESH MATERIALIZED VIEW public.signup_daily;
END; $function$;

-- --------------------------------------------------------
-- 5. View: recent_signups
-- --------------------------------------------------------
CREATE OR REPLACE VIEW public.recent_signups AS
 SELECT p.id AS profile_id,
    p.full_name,
    p.active_org_id,
    o.name AS org_name,
    p.created_at
   FROM profiles p
     LEFT JOIN organizations o ON o.id = p.active_org_id
  ORDER BY p.created_at DESC
 LIMIT 200;

-- --------------------------------------------------------
-- 6. Indexes (non-primary-key, non-unique-constraint)
-- --------------------------------------------------------

-- audit_log indexes
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON public.audit_log USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_org ON public.audit_log USING btree (org_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_org_scope_created ON public.audit_log USING btree (org_id, actor_scope, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_resource ON public.audit_log USING btree (resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_scope ON public.audit_log USING btree (actor_scope);
CREATE INDEX IF NOT EXISTS idx_audit_log_session ON public.audit_log USING btree (session_id) WHERE (session_id IS NOT NULL);

-- client_intelligence indexes
CREATE INDEX IF NOT EXISTS client_intel_org_client_idx ON public.client_intelligence USING btree (org_id, client_name);

-- clients indexes
CREATE INDEX IF NOT EXISTS idx_clients_org ON public.clients USING btree (org_id);
CREATE INDEX IF NOT EXISTS idx_clients_org_status ON public.clients USING btree (org_id, status);

-- contracts indexes
CREATE INDEX IF NOT EXISTS idx_contracts_client_id ON public.contracts USING btree (client_id);
CREATE INDEX IF NOT EXISTS idx_contracts_org ON public.contracts USING btree (org_id);
CREATE INDEX IF NOT EXISTS idx_contracts_org_status ON public.contracts USING btree (org_id, status);
CREATE INDEX IF NOT EXISTS idx_contracts_org_updated ON public.contracts USING btree (org_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_contracts_slug ON public.contracts USING btree (slug) WHERE (slug IS NOT NULL);

-- invite_codes indexes
CREATE INDEX IF NOT EXISTS idx_invite_codes_code ON public.invite_codes USING btree (code);

-- invoices indexes
CREATE INDEX IF NOT EXISTS idx_invoices_org ON public.invoices USING btree (org_id);

-- jobs indexes
CREATE INDEX IF NOT EXISTS idx_jobs_error_code ON public.jobs USING btree (error_code) WHERE (error_code IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_jobs_org_id ON public.jobs USING btree (org_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status_created ON public.jobs USING btree (status, created_at) WHERE (status = 'queued'::text);

-- org_brain indexes
CREATE INDEX IF NOT EXISTS org_brain_org_idx ON public.org_brain USING btree (org_id);

-- org_members indexes
CREATE INDEX IF NOT EXISTS idx_org_members_org ON public.org_members USING btree (org_id);
CREATE INDEX IF NOT EXISTS idx_org_members_profile ON public.org_members USING btree (profile_id);

-- organizations indexes
CREATE INDEX IF NOT EXISTS idx_organizations_custom_domain ON public.organizations USING btree (custom_domain) WHERE (custom_domain IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_organizations_slug ON public.organizations USING btree (slug);

-- page_views indexes
CREATE INDEX IF NOT EXISTS idx_page_views_doc_date ON public.page_views USING btree (document_type, document_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_views_document ON public.page_views USING btree (document_type, document_id);
CREATE INDEX IF NOT EXISTS idx_page_views_org ON public.page_views USING btree (org_id);
CREATE INDEX IF NOT EXISTS idx_page_views_org_date ON public.page_views USING btree (org_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_page_views_slug ON public.page_views USING btree (slug);
CREATE INDEX IF NOT EXISTS idx_page_views_time ON public.page_views USING btree (viewed_at DESC);

-- profiles indexes
CREATE INDEX IF NOT EXISTS idx_profiles_active_org ON public.profiles USING btree (active_org_id);

-- proposal_versions indexes
CREATE INDEX IF NOT EXISTS idx_proposal_versions_proposal ON public.proposal_versions USING btree (proposal_id, version_number DESC);

-- proposals indexes
CREATE INDEX IF NOT EXISTS idx_proposals_org ON public.proposals USING btree (org_id);
CREATE INDEX IF NOT EXISTS idx_proposals_org_status ON public.proposals USING btree (org_id, status);
CREATE INDEX IF NOT EXISTS idx_proposals_org_updated ON public.proposals USING btree (org_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_proposals_slug ON public.proposals USING btree (slug) WHERE (slug IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_proposals_status ON public.proposals USING btree (status);
CREATE INDEX IF NOT EXISTS proposals_brain_status_idx ON public.proposals USING btree (brain_status) WHERE (brain_status IS NOT NULL);
CREATE INDEX IF NOT EXISTS proposals_deal_outcome_idx ON public.proposals USING btree (deal_outcome) WHERE (deal_outcome IS NOT NULL);

-- prospect_intelligence indexes
CREATE INDEX IF NOT EXISTS idx_prospect_intel_org_name ON public.prospect_intelligence USING btree (org_id, prospect_name);

-- reports indexes
CREATE INDEX IF NOT EXISTS idx_reports_org ON public.reports USING btree (org_id);
CREATE INDEX IF NOT EXISTS idx_reports_org_status ON public.reports USING btree (org_id, status);

-- services indexes
CREATE INDEX IF NOT EXISTS idx_services_org ON public.services USING btree (org_id);

-- stripe_webhook_events indexes
CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_stripe_id ON public.stripe_webhook_events USING btree (stripe_event_id);

-- subscriptions indexes
CREATE INDEX IF NOT EXISTS idx_subscriptions_org ON public.subscriptions USING btree (org_id);

-- templates indexes
CREATE INDEX IF NOT EXISTS idx_templates_org ON public.templates USING btree (org_id);
CREATE INDEX IF NOT EXISTS idx_templates_type ON public.templates USING btree (type);

-- signup_daily materialized view index
CREATE INDEX IF NOT EXISTS idx_signup_daily_day_org ON public.signup_daily USING btree (signup_day, active_org_id);

-- waitlist indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_waitlist_email ON public.waitlist USING btree (email);

-- --------------------------------------------------------
-- 7. Triggers
-- --------------------------------------------------------

CREATE OR REPLACE TRIGGER set_agents_updated_at
  BEFORE UPDATE ON public.agents
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE OR REPLACE TRIGGER cc_assets_updated_at
  BEFORE UPDATE ON public.cc_assets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER update_cc_brand_colors_updated_at
  BEFORE UPDATE ON public.cc_brand_colors
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER cc_campaigns_updated_at
  BEFORE UPDATE ON public.cc_campaigns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER cc_clients_updated_at
  BEFORE UPDATE ON public.cc_clients
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER set_cc_notes_updated_at
  BEFORE UPDATE ON public.cc_notes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER cc_playbooks_updated_at
  BEFORE UPDATE ON public.cc_playbooks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER cc_products_updated_at
  BEFORE UPDATE ON public.cc_products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER set_cc_projects_updated_at
  BEFORE UPDATE ON public.cc_projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER update_cc_social_links_updated_at
  BEFORE UPDATE ON public.cc_social_links
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER set_cc_tasks_updated_at
  BEFORE UPDATE ON public.cc_tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER clients_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION update_clients_updated_at();

CREATE OR REPLACE TRIGGER contracts_updated_at
  BEFORE UPDATE ON public.contracts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER set_jobs_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER set_md_files_updated_at
  BEFORE UPDATE ON public.md_files
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE OR REPLACE TRIGGER organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER set_pipeline_runs_updated_at
  BEFORE UPDATE ON public.pipeline_runs
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE OR REPLACE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER proposals_updated_at
  BEFORE UPDATE ON public.proposals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER set_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION update_clients_updated_at();

CREATE OR REPLACE TRIGGER set_settings_updated_at
  BEFORE UPDATE ON public.settings
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE OR REPLACE TRIGGER subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER templates_updated_at
  BEFORE UPDATE ON public.templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Auth trigger: create profile + org when a new user signs up
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- --------------------------------------------------------
-- 8. Enable Row Level Security on ALL tables
-- --------------------------------------------------------

ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_brand_colors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_playbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cc_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_intelligence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.md_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_brain ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposal_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prospect_intelligence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------
-- 9. RLS Policies
-- --------------------------------------------------------

-- agent_runs
CREATE POLICY "Users can insert own agent runs" ON public.agent_runs FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own agent runs" ON public.agent_runs FOR UPDATE TO public USING (auth.uid() = user_id);
CREATE POLICY "Users can view own agent runs" ON public.agent_runs FOR SELECT TO public USING (auth.uid() = user_id);

-- agents
CREATE POLICY "Users can delete own agents" ON public.agents FOR DELETE TO public USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own agents" ON public.agents FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own agents" ON public.agents FOR UPDATE TO public USING (auth.uid() = user_id);
CREATE POLICY "Users can view own agents" ON public.agents FOR SELECT TO public USING (auth.uid() = user_id);

-- audit_log
CREATE POLICY "audit_log_select" ON public.audit_log FOR SELECT TO public USING ((org_id = active_org_id()) AND has_role('admin'::text));

-- cc_assets
CREATE POLICY "cc_assets_delete" ON public.cc_assets FOR DELETE TO public USING (auth.uid() = user_id);
CREATE POLICY "cc_assets_insert" ON public.cc_assets FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cc_assets_select" ON public.cc_assets FOR SELECT TO public USING (auth.uid() = user_id);
CREATE POLICY "cc_assets_update" ON public.cc_assets FOR UPDATE TO public USING (auth.uid() = user_id);

-- cc_brand_colors
CREATE POLICY "Users manage own brand colors" ON public.cc_brand_colors FOR ALL TO public USING (auth.uid() = user_id);

-- cc_campaigns
CREATE POLICY "cc_campaigns_delete" ON public.cc_campaigns FOR DELETE TO public USING (auth.uid() = user_id);
CREATE POLICY "cc_campaigns_insert" ON public.cc_campaigns FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cc_campaigns_select" ON public.cc_campaigns FOR SELECT TO public USING (auth.uid() = user_id);
CREATE POLICY "cc_campaigns_update" ON public.cc_campaigns FOR UPDATE TO public USING (auth.uid() = user_id);

-- cc_clients
CREATE POLICY "cc_clients_delete" ON public.cc_clients FOR DELETE TO public USING (auth.uid() = user_id);
CREATE POLICY "cc_clients_insert" ON public.cc_clients FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cc_clients_select" ON public.cc_clients FOR SELECT TO public USING (auth.uid() = user_id);
CREATE POLICY "cc_clients_update" ON public.cc_clients FOR UPDATE TO public USING (auth.uid() = user_id);

-- cc_notes
CREATE POLICY "Users manage own notes" ON public.cc_notes FOR ALL TO public USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- cc_playbooks
CREATE POLICY "cc_playbooks_delete" ON public.cc_playbooks FOR DELETE TO public USING (auth.uid() = user_id);
CREATE POLICY "cc_playbooks_insert" ON public.cc_playbooks FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cc_playbooks_select" ON public.cc_playbooks FOR SELECT TO public USING (auth.uid() = user_id);
CREATE POLICY "cc_playbooks_update" ON public.cc_playbooks FOR UPDATE TO public USING (auth.uid() = user_id);

-- cc_products
CREATE POLICY "cc_products_delete" ON public.cc_products FOR DELETE TO public USING (auth.uid() = user_id);
CREATE POLICY "cc_products_insert" ON public.cc_products FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cc_products_select" ON public.cc_products FOR SELECT TO public USING (auth.uid() = user_id);
CREATE POLICY "cc_products_update" ON public.cc_products FOR UPDATE TO public USING (auth.uid() = user_id);

-- cc_projects
CREATE POLICY "Users manage own projects" ON public.cc_projects FOR ALL TO public USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- cc_social_links
CREATE POLICY "Users manage own social links" ON public.cc_social_links FOR ALL TO public USING (auth.uid() = user_id);

-- cc_tasks
CREATE POLICY "Users manage own tasks" ON public.cc_tasks FOR ALL TO public USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- client_intelligence
CREATE POLICY "client_intelligence_org_isolation" ON public.client_intelligence FOR ALL TO public USING (org_id = active_org_id());

-- clients
CREATE POLICY "clients_delete" ON public.clients FOR DELETE TO public USING ((org_id = active_org_id()) AND has_role('member'::text));
CREATE POLICY "clients_insert" ON public.clients FOR INSERT TO public WITH CHECK ((org_id = active_org_id()) AND has_role('member'::text));
CREATE POLICY "clients_select" ON public.clients FOR SELECT TO public USING (org_id = active_org_id());
CREATE POLICY "clients_update" ON public.clients FOR UPDATE TO public USING ((org_id = active_org_id()) AND has_role('member'::text));

-- contracts
CREATE POLICY "contracts_delete" ON public.contracts FOR DELETE TO public USING ((org_id = active_org_id()) AND has_role('member'::text));
CREATE POLICY "contracts_insert" ON public.contracts FOR INSERT TO public WITH CHECK ((org_id = active_org_id()) AND has_role('member'::text));
CREATE POLICY "contracts_public_view" ON public.contracts FOR SELECT TO anon USING ((status = ANY (ARRAY['sent','signed','active','completed'])) AND (slug IS NOT NULL));
CREATE POLICY "contracts_select" ON public.contracts FOR SELECT TO public USING (org_id = active_org_id());
CREATE POLICY "contracts_update" ON public.contracts FOR UPDATE TO public USING ((org_id = active_org_id()) AND has_role('member'::text));

-- invite_codes
CREATE POLICY "Service role only" ON public.invite_codes FOR ALL TO public USING (auth.role() = 'service_role'::text);

-- invoices
CREATE POLICY "invoices_select" ON public.invoices FOR SELECT TO public USING ((org_id = active_org_id()) AND has_role('admin'::text));

-- jobs
CREATE POLICY "jobs_cancel" ON public.jobs FOR UPDATE TO authenticated USING (org_id = active_org_id()) WITH CHECK (status = 'cancelled'::text);
CREATE POLICY "jobs_insert" ON public.jobs FOR INSERT TO authenticated WITH CHECK (org_id = active_org_id());
CREATE POLICY "jobs_select" ON public.jobs FOR SELECT TO authenticated USING (org_id = active_org_id());

-- md_files
CREATE POLICY "Users can delete own files" ON public.md_files FOR DELETE TO public USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own files" ON public.md_files FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own files" ON public.md_files FOR UPDATE TO public USING (auth.uid() = user_id);
CREATE POLICY "Users can view own files" ON public.md_files FOR SELECT TO public USING (auth.uid() = user_id);

-- org_brain
CREATE POLICY "org_brain_org_isolation" ON public.org_brain FOR ALL TO public USING (org_id = active_org_id());

-- org_members
CREATE POLICY "org_members_delete" ON public.org_members FOR DELETE TO public USING ((org_id = active_org_id()) AND has_role('admin'::text) AND (role <> 'owner'::text));
CREATE POLICY "org_members_insert" ON public.org_members FOR INSERT TO public WITH CHECK ((org_id = active_org_id()) AND has_role('admin'::text));
CREATE POLICY "org_members_select" ON public.org_members FOR SELECT TO public USING (org_id = active_org_id());
CREATE POLICY "org_members_update" ON public.org_members FOR UPDATE TO public USING ((org_id = active_org_id()) AND has_role('admin'::text) AND (role <> 'owner'::text));

-- organizations
CREATE POLICY "org_select" ON public.organizations FOR SELECT TO public USING (id IN (SELECT org_members.org_id FROM org_members WHERE (org_members.profile_id = auth.uid())));
CREATE POLICY "org_update" ON public.organizations FOR UPDATE TO public USING ((id = active_org_id()) AND has_role('owner'::text));

-- page_views
CREATE POLICY "page_views_insert" ON public.page_views FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "page_views_select" ON public.page_views FOR SELECT TO public USING (org_id = active_org_id());

-- pipeline_runs
CREATE POLICY "Users can insert own pipeline runs" ON public.pipeline_runs FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own pipeline runs" ON public.pipeline_runs FOR UPDATE TO public USING (auth.uid() = user_id);
CREATE POLICY "Users can view own pipeline runs" ON public.pipeline_runs FOR SELECT TO public USING (auth.uid() = user_id);

-- profiles
CREATE POLICY "profile_insert" ON public.profiles FOR INSERT TO public WITH CHECK (id = auth.uid());
CREATE POLICY "profile_select_org" ON public.profiles FOR SELECT TO public USING (id IN (SELECT org_members.profile_id FROM org_members WHERE (org_members.org_id = active_org_id())));
CREATE POLICY "profile_select_own" ON public.profiles FOR SELECT TO public USING (id = auth.uid());
CREATE POLICY "profile_update" ON public.profiles FOR UPDATE TO public USING (id = auth.uid());

-- proposal_versions
CREATE POLICY "Users can insert own org versions" ON public.proposal_versions FOR INSERT TO public WITH CHECK (org_id = (SELECT profiles.active_org_id FROM profiles WHERE (profiles.id = auth.uid())));
CREATE POLICY "Users can view own org versions" ON public.proposal_versions FOR SELECT TO public USING (org_id = (SELECT profiles.active_org_id FROM profiles WHERE (profiles.id = auth.uid())));

-- proposals
CREATE POLICY "proposals_delete" ON public.proposals FOR DELETE TO public USING ((org_id = active_org_id()) AND has_role('member'::text));
CREATE POLICY "proposals_insert" ON public.proposals FOR INSERT TO public WITH CHECK ((org_id = active_org_id()) AND has_role('member'::text));
CREATE POLICY "proposals_public_view" ON public.proposals FOR SELECT TO anon USING ((status = 'published'::text) AND (slug IS NOT NULL));
CREATE POLICY "proposals_select" ON public.proposals FOR SELECT TO public USING (org_id = active_org_id());
CREATE POLICY "proposals_update" ON public.proposals FOR UPDATE TO public USING ((org_id = active_org_id()) AND has_role('member'::text));

-- prospect_intelligence
CREATE POLICY "prospect_intel_org_isolation" ON public.prospect_intelligence FOR ALL TO public USING (org_id = active_org_id());
CREATE POLICY "prospect_intel_service" ON public.prospect_intelligence FOR ALL TO service_role USING (true) WITH CHECK (true);

-- reports
CREATE POLICY "reports_delete" ON public.reports FOR DELETE TO public USING ((org_id = active_org_id()) AND has_role('member'::text));
CREATE POLICY "reports_insert" ON public.reports FOR INSERT TO public WITH CHECK ((org_id = active_org_id()) AND has_role('member'::text));
CREATE POLICY "reports_public_view" ON public.reports FOR SELECT TO anon USING ((status = 'published'::text) AND (slug IS NOT NULL));
CREATE POLICY "reports_select" ON public.reports FOR SELECT TO public USING (org_id = active_org_id());
CREATE POLICY "reports_update" ON public.reports FOR UPDATE TO public USING ((org_id = active_org_id()) AND has_role('member'::text));

-- services
CREATE POLICY "services_delete" ON public.services FOR DELETE TO public USING ((org_id = active_org_id()) AND has_role('admin'::text));
CREATE POLICY "services_insert" ON public.services FOR INSERT TO public WITH CHECK ((org_id = active_org_id()) AND has_role('admin'::text));
CREATE POLICY "services_select" ON public.services FOR SELECT TO public USING (org_id = active_org_id());
CREATE POLICY "services_update" ON public.services FOR UPDATE TO public USING ((org_id = active_org_id()) AND has_role('admin'::text));

-- settings
CREATE POLICY "Users can delete own settings" ON public.settings FOR DELETE TO public USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own settings" ON public.settings FOR INSERT TO public WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own settings" ON public.settings FOR UPDATE TO public USING (auth.uid() = user_id);
CREATE POLICY "Users can view own settings" ON public.settings FOR SELECT TO public USING (auth.uid() = user_id);

-- stripe_webhook_events
CREATE POLICY "admin_damara_by_uid" ON public.stripe_webhook_events FOR ALL TO authenticated USING ((SELECT auth.uid()) = '289e828d-011b-4aab-9f49-174154c52846'::uuid) WITH CHECK ((SELECT auth.uid()) = '289e828d-011b-4aab-9f49-174154c52846'::uuid);
CREATE POLICY "deny_authenticated_and_anon" ON public.stripe_webhook_events FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- subscriptions
CREATE POLICY "subscriptions_select" ON public.subscriptions FOR SELECT TO public USING (org_id = active_org_id());

-- system_settings
CREATE POLICY "system_settings_select" ON public.system_settings FOR SELECT TO authenticated USING (true);

-- templates
CREATE POLICY "Anyone can view system templates" ON public.templates FOR SELECT TO public USING ((is_system = true) AND (org_id IS NULL));
CREATE POLICY "templates_delete" ON public.templates FOR DELETE TO public USING ((org_id = active_org_id()) AND has_role('member'::text));
CREATE POLICY "templates_insert" ON public.templates FOR INSERT TO public WITH CHECK ((org_id = active_org_id()) AND has_role('member'::text));
CREATE POLICY "templates_select" ON public.templates FOR SELECT TO public USING (org_id = active_org_id());
CREATE POLICY "templates_update" ON public.templates FOR UPDATE TO public USING ((org_id = active_org_id()) AND has_role('member'::text));

-- waitlist: RLS enabled but no policies (insert handled by service role / API)

-- --------------------------------------------------------
-- 10. Storage Buckets
-- --------------------------------------------------------

INSERT INTO storage.buckets (id, name, public) VALUES ('Images', 'Images', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('command-center', 'command-center', false) ON CONFLICT (id) DO NOTHING;

-- --------------------------------------------------------
-- 11. Storage Policies
-- --------------------------------------------------------

CREATE POLICY "Authenticated users can upload documents" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'documents'::text);
CREATE POLICY "Service role full access on documents" ON storage.objects FOR ALL TO public USING (bucket_id = 'documents'::text) WITH CHECK (bucket_id = 'documents'::text);
CREATE POLICY "cc_storage_delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'command-center'::text);
CREATE POLICY "cc_storage_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'command-center'::text);
CREATE POLICY "cc_storage_select" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'command-center'::text);
CREATE POLICY "cc_storage_update" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'command-center'::text);

-- --------------------------------------------------------
-- End of baseline migration
-- --------------------------------------------------------
