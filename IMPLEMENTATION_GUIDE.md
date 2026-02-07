# Boots Portal — Implementation Guide

## Overview

This guide covers how to deploy the Boots Portal for a new client (single-client build) and how to run the white-label templatized version for repeat sales.

The portal includes:
- Proposal builder with rich editing, preview, and shareable public links
- Contract generator with structured scope, payment terms, IP options, and signature blocks
- Client management
- Service catalog
- Auth-protected admin with JWT
- Print-to-PDF from browser
- Deployed on Vercel + Supabase

---

## Part 1: Single Client Implementation

### Prerequisites
- Node.js 18+
- Vercel account (free tier works)
- Supabase account (free tier works — 2 project limit)
- ~2-3 hours for full setup + customization

### Step 1: Clone and Configure

```bash
# Copy the project
cp -r /Users/agentboots/AI/services/boots-proposals /path/to/client-portal
cd /path/to/client-portal

# Install dependencies
npm install
```

### Step 2: Create Supabase Project

1. Go to https://supabase.com/dashboard
2. Create new project (pick region closest to client)
3. Note down:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **Anon key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **Service role key** → `SUPABASE_SERVICE_ROLE_KEY`

### Step 3: Run Database Migrations

In Supabase SQL Editor, run these in order:

**Migration 1: Core tables**

```sql
-- Helper function for auto-updating timestamps
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Services table
CREATE TABLE services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT 'blue',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No public access to services" ON services FOR ALL USING (false);
CREATE TRIGGER services_updated_at BEFORE UPDATE ON services
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Clients table
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  service_category TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'lead' CHECK (status IN ('active', 'lead', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No public access to clients" ON clients FOR ALL USING (false);
CREATE TRIGGER clients_updated_at BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Proposals table
CREATE TABLE proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  project_name TEXT NOT NULL DEFAULT 'Untitled Proposal',
  client_name TEXT NOT NULL DEFAULT '',
  subtitle TEXT NOT NULL DEFAULT '',
  prepared_for TEXT NOT NULL DEFAULT '',
  cover_footer_text TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL DEFAULT '1.0',
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  images JSONB DEFAULT '{}',
  executive_summary JSONB NOT NULL DEFAULT '{"overview_paragraphs":[],"cards":[]}',
  problem_section JSONB NOT NULL DEFAULT '{"title":"Why This Matters","paragraphs":[]}',
  features JSONB NOT NULL DEFAULT '{"intro":"","items":[]}',
  architecture JSONB NOT NULL DEFAULT '{"intro":"","rows":[],"note":""}',
  tech_stack JSONB NOT NULL DEFAULT '[]',
  timeline JSONB NOT NULL DEFAULT '[]',
  pricing JSONB NOT NULL DEFAULT '{"intro":"","rows":[],"total_label":"","total_amount":"","notes":[]}',
  about_section JSONB NOT NULL DEFAULT '{"paragraphs":[],"stats":[]}',
  next_steps JSONB NOT NULL DEFAULT '{"steps":[],"footer":""}',
  comparison JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read of published proposals" ON proposals
  FOR SELECT USING (status = 'published');
CREATE POLICY "No public write to proposals" ON proposals
  FOR INSERT USING (false);
CREATE POLICY "No public update to proposals" ON proposals
  FOR UPDATE USING (false);
CREATE POLICY "No public delete from proposals" ON proposals
  FOR DELETE USING (false);
CREATE TRIGGER proposals_updated_at BEFORE UPDATE ON proposals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Contracts table
CREATE TABLE contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  proposal_id UUID REFERENCES proposals(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'Untitled Contract',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'signed', 'active', 'completed', 'cancelled')),
  effective_date TEXT,
  project_name TEXT NOT NULL DEFAULT '',
  client_name TEXT NOT NULL DEFAULT '',
  provider_name TEXT NOT NULL DEFAULT '',
  scope_description TEXT NOT NULL DEFAULT '',
  scope_deliverables JSONB NOT NULL DEFAULT '[]',
  payment_deposit TEXT NOT NULL DEFAULT '50%',
  payment_prototype TEXT NOT NULL DEFAULT '25%',
  payment_final TEXT NOT NULL DEFAULT '25%',
  payment_methods TEXT NOT NULL DEFAULT '',
  late_fee_terms TEXT NOT NULL DEFAULT '',
  ip_option TEXT NOT NULL DEFAULT 'A' CHECK (ip_option IN ('A', 'B', 'C')),
  ip_details TEXT NOT NULL DEFAULT '',
  revision_rounds INTEGER NOT NULL DEFAULT 2,
  revision_rate TEXT NOT NULL DEFAULT '$150/hour',
  timeline_days TEXT NOT NULL DEFAULT '',
  prototype_review_days INTEGER NOT NULL DEFAULT 5,
  maintenance_tier TEXT NOT NULL DEFAULT 'none' CHECK (maintenance_tier IN ('none', 'basic', 'standard', 'premium')),
  maintenance_rate TEXT NOT NULL DEFAULT '',
  confidentiality_years INTEGER NOT NULL DEFAULT 2,
  termination_notice_days INTEGER NOT NULL DEFAULT 14,
  governing_state TEXT NOT NULL DEFAULT 'Illinois',
  total_value TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  signed_date TEXT,
  slug TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No public access to contracts" ON contracts FOR ALL USING (false);
CREATE TRIGGER contracts_updated_at BEFORE UPDATE ON contracts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE INDEX idx_contracts_slug ON contracts(slug) WHERE slug IS NOT NULL;
CREATE INDEX idx_contracts_client_id ON contracts(client_id);
```

### Step 4: Set Up Environment

Create `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
JWT_SECRET=generate-a-random-64-char-string
ADMIN_PASSWORD=clients-chosen-password
```

Generate a JWT secret:
```bash
openssl rand -hex 32
```

### Step 5: Customize Branding

Files to modify for each client:

| File | What to Change |
|------|----------------|
| `components/PortalHeader.tsx` | Logo image URL, brand name ("Boots Portal" → "Client Portal") |
| `components/ProposalRenderer.tsx` | Company name in cover, about section defaults |
| `components/ContractRenderer.tsx` | `provider_name` default, brand name in header |
| `components/contract-renderer.css` | Gold accent color `#c8a84e` → client's brand color |
| `components/proposal-renderer.css` | CSS variables for colors |
| `app/globals.css` | CSS custom properties (`--gold`, `--navy`, etc.) |
| `app/layout.tsx` | Page title, favicon |

**Quick brand color swap** — search and replace these CSS variables in `globals.css`:
- `--gold` → client's primary accent
- `--gold-dark` → darker variant
- `--navy` → client's dark background (or keep navy)

### Step 6: Deploy to Vercel

```bash
# Link to new Vercel project
npx vercel link

# Set environment variables
npx vercel env add NEXT_PUBLIC_SUPABASE_URL
npx vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
npx vercel env add SUPABASE_SERVICE_ROLE_KEY
npx vercel env add JWT_SECRET
npx vercel env add ADMIN_PASSWORD

# Deploy
npx vercel --prod
```

Optional: Connect client's custom domain in Vercel dashboard.

### Step 7: Seed Initial Data

Add the client's service categories through the portal UI (`/services`), or seed via SQL:

```sql
INSERT INTO services (name, description, color, sort_order) VALUES
('Service One', 'Description', 'blue', 1),
('Service Two', 'Description', 'purple', 2);
```

### Step 8: Client Handoff

Provide the client with:
1. Portal URL (e.g., `clientname-portal.vercel.app` or their custom domain)
2. Admin password
3. Quick walkthrough: how to create proposals, contracts, manage clients
4. Public link format: `/p/slug` for proposals, `/c/slug` for contracts

---

## Part 2: White-Label Template System

### The Template Approach

Instead of copying the full repo each time, maintain a single template with configuration-driven customization.

### Directory Structure

```
boots-portal-template/          ← The master template (this repo)
├── app/                        ← Shared application code (don't modify per client)
├── components/                 ← Shared components
├── lib/                        ← Shared utilities
├── config/                     ← CLIENT-SPECIFIC CONFIG
│   └── brand.ts                ← All branding in one file
├── .env.local                  ← Per-deployment secrets
└── IMPLEMENTATION_GUIDE.md     ← This file
```

### Step 1: Create the Brand Config

Create `config/brand.ts` (one file controls all branding):

```typescript
export const BRAND = {
  // Company info
  companyName: 'Boots On The Ground AI',
  companyShort: 'Boots AI',
  portalName: 'Boots Portal',
  location: 'Aurora, IL',
  tagline: 'AI Solutions for Small Business',

  // Logo
  logoUrl: 'https://your-supabase.supabase.co/storage/v1/object/public/Images/logo.jpg',

  // Colors (update globals.css to reference these or swap directly)
  colors: {
    gold: '#c8a84e',
    goldDark: '#b8952e',
    navy: '#0a1628',
    navyLight: '#0f1d35',
  },

  // Contract defaults
  contractDefaults: {
    providerName: 'Boots On The Ground AI',
    governingState: 'Illinois',
    paymentMethods: 'Zelle, Venmo, ACH transfer, or check',
    lateFeeTerms: 'Invoices unpaid after 15 days will incur a 1.5% monthly late fee.',
    revisionRate: '$150/hour',
    revisionRounds: 2,
    confidentialityYears: 2,
    terminationNoticeDays: 14,
  },

  // Proposal defaults
  proposalDefaults: {
    coverFooter: 'Boots On The Ground AI &bull; Aurora, IL &bull; AI Solutions for Small Business',
    aboutParagraphs: [
      'Boots On The Ground AI is a local AI solutions company based in Aurora, Illinois.',
    ],
    aboutStats: [
      { number: 'AI', label: 'First Approach' },
      { number: 'IL', label: 'Local to Chicagoland' },
      { number: '100%', label: 'Builder-Owned' },
      { number: '24/7', label: 'AI Never Sleeps' },
    ],
  },
};
```

### Step 2: Wire Brand Config Into Components

Replace hardcoded strings with imports from `config/brand.ts`:

```typescript
import { BRAND } from '@/config/brand';

// In PortalHeader:
<span>{BRAND.portalName}</span>
<img src={BRAND.logoUrl} />

// In ContractRenderer:
<div className="contract-brand">{BRAND.companyName}</div>

// In ContractEditor emptyContract():
provider_name: BRAND.contractDefaults.providerName,
governing_state: BRAND.contractDefaults.governingState,
// etc.

// In ProposalEditor emptyProposal():
cover_footer_text: BRAND.proposalDefaults.coverFooter,
// etc.
```

### Step 3: New Client Workflow

For each new client:

1. **Clone template**
   ```bash
   cp -r boots-portal-template client-name-portal
   cd client-name-portal
   ```

2. **Edit `config/brand.ts`** — update company name, logo, colors, defaults

3. **Update `globals.css`** — swap color variables if needed

4. **Create Supabase project** — run the migration SQL (copy from Step 3 above)

5. **Create `.env.local`** — with client's Supabase credentials + password

6. **Deploy**
   ```bash
   npx vercel link  # creates new Vercel project
   npx vercel env add ...
   npx vercel --prod
   ```

7. **Seed services** — add client's service categories

8. **Handoff** — URL + password + quick training

### Estimated Time Per New Client

| Task | Time |
|------|------|
| Clone + brand config | 15 min |
| Create Supabase project + run migrations | 10 min |
| Set env vars + deploy | 10 min |
| Seed services | 5 min |
| Quick client walkthrough | 15 min |
| **Total** | **~1 hour** |

---

## Part 3: Pricing Cheat Sheet

### Single Custom Build
- **Price:** $4,000 - $8,000
- **Your time:** 2-3 hours (setup + customization + walkthrough)
- **Margin:** Extremely high
- **Sell as:** "Custom business operations portal with proposal + contract generation"

### White-Label (Templatized)
- **Price:** $2,500 - $5,000
- **Your time:** ~1 hour per client
- **Margin:** Even higher — template is built, just configure and deploy
- **Sell as:** "Branded proposal & contract portal, deployed in your name"

### Monthly Maintenance Add-On
- **Price:** $300 - $500/month
- **Includes:** Hosting, updates, bug fixes, minor tweaks
- **Your cost:** ~$0-20/mo (Vercel free tier + Supabase free tier covers most clients)

### Value Proposition for Sales Calls
> "Right now you're probably using a mix of Google Docs, email attachments, and maybe DocuSign. This replaces all of that with your own branded portal — professional proposals, contracts with e-signature-ready layouts, client management, all at a shareable link. Your clients see YOUR brand, not some third-party tool."

**SaaS tools it replaces (for ROI framing):**
- Proposify / PandaDoc: $49-99/mo
- DocuSign: $25-65/mo
- Basic CRM: $25-50/mo
- **Total:** ~$100-200/mo = $1,200-2,400/year

A one-time $3,500-5,000 build pays for itself in 18-24 months. After that, pure savings.

---

## Part 4: Files Reference

### Core Application Files
```
app/
  api/contracts/           ← Contract CRUD + publish
  api/proposals/           ← Proposal CRUD + publish
  api/clients/             ← Client CRUD
  api/services/            ← Service CRUD
  api/auth/                ← JWT login/logout
  contracts/               ← Contract list + editor pages
  c/[slug]/                ← Public contract view
  contract-preview/[id]/   ← Admin contract preview
  edit/[id]/               ← Proposal editor
  p/[slug]/                ← Public proposal view
  preview/[id]/            ← Admin proposal preview
  clients/                 ← Client management
  services/                ← Service catalog
  login/                   ← Login page
  page.tsx                 ← Dashboard (proposals list)

components/
  ContractEditor.tsx       ← Tabbed contract editor
  ContractRenderer.tsx     ← Professional B&W contract layout
  contract-renderer.css    ← Contract print styles
  ProposalEditor.tsx       ← Tabbed proposal editor
  ProposalRenderer.tsx     ← Rich proposal display
  proposal-renderer.css    ← Proposal styles
  PortalHeader.tsx         ← Nav with tabs
  ProposalToolbar.tsx      ← PDF export button
  SafeHtml.tsx             ← XSS-safe HTML rendering
  icons.tsx                ← Icon components

lib/
  types.ts                 ← All TypeScript interfaces
  supabase.ts              ← DB client setup
  auth.ts                  ← JWT utilities

proxy.ts                   ← Auth middleware (Next.js 16)
```

### Per-Client Customization Touchpoints
1. `config/brand.ts` — all branding (create this file)
2. `.env.local` — Supabase credentials + admin password
3. `app/globals.css` — color variables
4. Supabase SQL — run the migration once
5. Vercel — deploy + optional custom domain
