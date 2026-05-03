


⸻

# Smart Proposal Client Intel System

Human-in-the-loop approval is absolutely needed for intelligent client intel. Not optional. This is where Boots can be better than PandaDoc without becoming a creepy/unreliable data scraper. 🛡️

The right framing is:

Boots should not “scrape and assume.”
Boots should collect, extract, score, summarize, and ask the user to approve what becomes client memory.
Goal

Before generating a proposal, Boots should build a Client Intel Brief that answers:  Who is this client?
-What do they do?
-What are they likely trying to solve?
-What language do they use?
-What services/offers fit them?
-What risks or assumptions should we avoid?
-What should Boots remember for future proposals?

# 1. Client Intel Sources

## Tier 1 — User-provided sources

These are safest and highest value.

Source	Example	Trust Level
Meeting notes	call notes, discovery notes	High
Uploaded docs	RFP, SOW, brief, old proposal	High
CRM/client form	industry, budget, service need	High
Past proposals	won/lost proposals	High
Email/chat snippets	approved by user	Medium-high

This should be the first source of truth.

## Tier 2 — Public web sources

Useful, but lower trust.

Source	What to extract
Client website	services, positioning, audience, tone
About page	company summary, leadership, differentiators
Services/products page	offerings and business model
Case studies/blog	priorities, verticals, credibility
Careers page	growth signals, hiring needs
LinkedIn/company profile	size, industry, recent activity
Google Business Profile	location, reviews, service areas
Social profiles	tone, campaigns, customer language

Important: do not silently scrape everything and treat it as truth.

## Tier 3 — External enrichment

Add later, not v1.

Source	Use
Clearbit/Apollo/Clay	company enrichment
BuiltWith	tech stack
Crunchbase	funding signals
Yelp/Google reviews	customer pain language
News search	recent changes

This becomes a paid/pro feature later.

# 2. What Client Intel Should Extract
A. Company Profile
type ClientCompanyProfile = {
  companyName?: string;
  website?: string;
  industry?: string;
  location?: string;
  companySizeEstimate?: string;
  businessModel?: string;
  targetCustomers?: string[];
  servicesOrProducts?: string[];
  positioning?: string;
};

Use this to personalize the proposal intro and scope.

B. Client Pain Signals
type ClientPainSignals = {
  explicitPainPoints: string[];
  inferredPainPoints: string[];
  urgencySignals: string[];
  operationalGaps: string[];
  growthSignals: string[];
};

Example:

Explicit:
- Needs faster proposal turnaround

Inferred:
- Website has multiple service lines but weak conversion flow
- Hiring for admin role may indicate process bottleneck

Separate explicit from inferred. That distinction matters.

C. Language + Tone
type ClientVoiceProfile = {
  tone: "formal" | "friendly" | "technical" | "luxury" | "local" | "clinical";
  commonPhrases: string[];
  brandWords: string[];
  avoidedWords: string[];
};

This lets Boots write proposals that sound aligned with the client’s world.

D. Buying Context
type BuyingContext = {
  buyerType?: "owner" | "operator" | "marketing" | "finance" | "technical" | "unknown";
  likelyDecisionCriteria: string[];
  likelyObjections: string[];
  budgetSensitivity?: "low" | "medium" | "high" | "unknown";
  timelinePressure?: string;
};

This is gold for proposal quality.

E. Opportunity Fit
type OpportunityFit = {
  recommendedServices: string[];
  crossSellIdeas: string[];
  notRecommended: string[];
  reasoning: string[];
};

This prevents Boots from pitching everything.

F. Risk / Compliance Flags
type ClientIntelRisk = {
  riskType:
    | "medical"
    | "legal"
    | "financial"
    | "regulated_industry"
    | "privacy"
    | "unsupported_claim"
    | "low_confidence";
  description: string;
  severity: "low" | "medium" | "high";
  requiresHumanApproval: boolean;
};

For med spas, healthcare, legal, finance, insurance, employment, real estate — yes, always flag.

# 3. Recommended Supabase Tables

Do not cram all of this into clients. Keep raw, extracted, approved, and memory separate.

client_intel_runs

Tracks each intel-gathering job.

create table client_intel_runs (
  id uuid primary key default uuid_generate_v4(),
  org_id uuid not null,
  client_id uuid,
  proposal_id uuid,
  status text not null default 'pending',
  source_mode text not null,
  confidence numeric default 0,
  requires_approval boolean default true,
  approved_at timestamptz,
  approved_by uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
client_intel_sources

Stores where the intel came from.

create table client_intel_sources (
  id uuid primary key default uuid_generate_v4(),
  intel_run_id uuid not null references client_intel_runs(id) on delete cascade,
  source_type text not null,
  source_url text,
  source_title text,
  raw_text text,
  trust_level text not null default 'medium',
  fetched_at timestamptz default now()
);

Source types:
Source types:
type ClientIntelSourceType =  | "meeting_notes"  | "uploaded_doc"  | "website"  | "linkedin"  | "google_business"  | "crm"  | "manual_entry"  | "past_proposal";

client_intel_findings
Stores extracted findings before approval.
create table client_intel_findings (  id uuid primary key default uuid_generate_v4(),  intel_run_id uuid not null references client_intel_runs(id) on delete cascade,  category text not null,  finding text not null,  evidence text,  confidence numeric default 0,  is_inferred boolean default false,  approved_at timestamptz,  approved_by uuid,  rejected_at timestamptz,  created_at timestamptz default now());
Categories:
type ClientIntelCategory =  | "company_profile"  | "pain_signal"  | "voice"  | "buying_context"  | "opportunity_fit"  | "risk"  | "missing_info";

client_memory
Only approved findings should become memory.
create table client_memory (  id uuid primary key default uuid_generate_v4(),  org_id uuid not null,  client_id uuid not null,  memory_type text not null,  label text not null,  value jsonb not null,  source_intel_finding_id uuid,  approved_at timestamptz not null,  approved_by uuid not null,  created_at timestamptz default now());
Hard rule:
No unapproved intel gets written to client_memory.

