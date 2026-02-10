# Boots Portal — Project Context

> Read this file at session start instead of re-reading 15+ source files.
> Source: `/Users/agentboots/AI/services/boots-proposal-system/`
> Live: `boots-proposals.vercel.app`
> Supabase: `gqqzaphchpedaczatonq` (us-east-1)


##Purpose###


Boots Portal is an AI-powered business operations platform built by Boots On The Ground AI. It automates the most painful parts of running a service business: creating proposals from meeting notes in 60 seconds, converting them to contracts with one click, managing clients, and tracking engagement. It was built for internal use, but it solves a universal problem that 76+ million freelancers and service businesses face every day.
The platform now includes a second major capability: the AI Report Builder. This feature takes complex, data-heavy reports (clinical studies, toxicology assessments, compliance documentation) and automates the compilation process. Users upload a protocol or example report as a template, map their source data to each section, and the AI generates a complete, structured report section-by-section with human review at every step. This is not a nice-to-have add-on. It is a second product line that opens an entirely different market at a significantly higher price point.
The Bottom Line
The proposal management software market is valued at $2.9 billion and growing at 12-18% annually. The AI report automation market is part of the $36 billion AI productivity tools market growing at 15-19% per year. With two product lines, Boots Portal can serve small service businesses with the proposal pipeline (Track A) and research labs, consultancies, and regulated industries with the Report Builder (Track B). These are different buyers, different price points, and different sales motions, but they run on the same platform.
2. The Market Opportunity
Market Size
Boots Portal sits at the intersection of four large, growing markets:

Sources: Fortune Business Insights, Grand View Research, Future Market Insights, Precedence Research


#Who Needs the Proposal Pipeline
76.4 million freelancers in the US (36% of the workforce), growing to 90.4 million by 2027
51.1 million independent contractors who send proposals and sign contracts regularly
35% of small businesses still using manual methods (Google Docs, Word, email) for proposals
Who Needs the Report Builder
Research labs and CROs compiling preclinical safety assessments, toxicology reports, and study summaries that take 40-80 hours each manually
Compliance consultancies producing regulatory documentation, audit reports, and assessment findings for clients in healthcare, finance, and legal
Engineering and environmental firms generating site assessments, inspection reports, and technical evaluations from field data and lab results
Any professional services firm that produces structured, data-driven reports as a core deliverable and spends significant labor hours compiling them

##Why Now
Competitor pricing backlash. HoneyBook raised prices 89.5% in 2025, causing a user exodus. Fiverr Workspace is shutting down entirely on March 1, 2026. Users are actively looking for alternatives right now.
AI expectations are rising. Small business owners now expect AI features in their tools, but only 15% have actually adopted them. There is a massive gap between demand and adoption, and the reason is complexity. A tool that makes AI simple wins.
Report automation is greenfield. There is no affordable, accessible tool that lets a small research lab or consultancy upload a protocol, map their data, and get a structured report generated section-by-section. Enterprise tools like Veeva and IQVIA charge six figures. The Report Builder fills the gap between manual Word documents and enterprise platforms.

##Competitive Landscape
Here is a direct comparison of the tools small service businesses are choosing from today, organized by what matters most: price, features, and where they fall short.
Proposal Tool Pricing Comparison

###What They All Have in Common
Every competitor shares the same approach: they are document builders with e-signature bolted on. You fill in fields, pick a template, and send it to the client. The AI features, when they exist at all, are surface-level text generation. None of them take raw meeting notes and generate a complete proposal. And none of them offer a report generation engine for complex, data-driven documents.
The Gaps Nobody Has Filled
AI-first proposal generation. Nobody generates full proposals from meeting notes, voice transcripts, or uploaded documents. This is your biggest differentiator.
One-click proposal-to-contract conversion. Most tools treat proposals and contracts as separate workflows. Boots Portal connects them with a single click.
AI Report Builder for complex documents. No affordable tool automates the compilation of structured, data-heavy reports from protocols and source documents. Enterprise tools charge six figures. The gap between manual Word and Veeva/IQVIA is wide open.
White-label ready out of the box. Competitors charge premium tiers ($59-199/mo) for custom branding. Boots Portal does it with a single config file at every tier.
True affordability for solopreneurs. Per-user pricing punishes growing teams. HoneyBook raised prices 89% in one year. There is real demand for a tool that stays affordable.



##Our Competitive Advantage

Boots Portal has six advantages that no single competitor can match:
1. Built It for Myself First
This was not built by a product team guessing what freelancers need. You built it because you needed it. Every feature exists because it solved a real problem in a real business. When you demo Boots Portal, you are showing your own live system, not a staged product demo.
2. AI That Actually Does the Work
Competitors offer AI as a text assistant (help me write this paragraph). Boots Portal offers AI as a workflow engine (take my meeting notes, generate the entire proposal, and populate every section). Your competitors help people write proposals. Your tool writes proposals for people.
3. The Full Pipeline in One Tool
Proposal creation, contract generation, client management, service catalog, template library, and view tracking, all in one system. Most small businesses use 3-5 separate tools to accomplish what Boots Portal does in one. The one-click proposal-to-contract conversion alone saves hours per deal.
4. The Report Builder Has No Affordable Competitor
The AI Report Builder sits in a completely uncontested space at the small business and mid-market level. Enterprise report automation tools like Veeva Vault and IQVIA cost six figures annually and require dedicated IT teams. Manual report compilation in Word takes 40-80 hours per report. Boots Portal fills the massive gap between these two extremes. There is no affordable, accessible tool that lets a research lab or consultancy upload a protocol, map source data, and generate a structured report with AI. You are first to market at this price point.
5. White-Label Is Not a Premium Feature
Every competitor gates custom branding behind their most expensive tier. Boots Portal was designed white-label from day one. You can offer full branding at your lowest tier, a move that makes competitors look greedy by comparison.
6. You Are the Target Customer
You run a small AI services business. You sell to small businesses. You understand the budget constraints, the time pressure, and the frustration of enterprise tools that were not built for companies your size. Basecamp, ConvertKit, and Calendly were all built this way.

7. The Report Builder: Premium Add-On
What It Does
The Report Builder automates the compilation of complex, structured reports from source documents. It works in three steps:
Upload Protocol. The user uploads an example report or template that serves as the protocol. The system extracts the study design, section structure, and formatting requirements to create a report skeleton.
Map Data. The user uploads source documents (appendices, lab results, study data, raw findings) and maps each one to its corresponding protocol section. The system ingests and indexes all source material.
Generate Section-by-Section. The AI generates each section of the report using the targeted data from the mapped sources. The user reviews and approves each section before moving to the next. The final output is a complete, structured report.
Why This Is a Separate Product Line
The Report Builder serves a fundamentally different buyer than the proposal pipeline:

8.  Use Cases Beyond Clinical Research
While the first implementation targets toxicology and clinical reports, the Report Builder architecture is general-purpose. Anywhere a professional compiles a structured report from multiple data sources, this tool applies:
Environmental assessments: Site inspection data, lab results, regulatory requirements compiled into environmental impact reports
Financial audits: Multiple data sources (bank statements, GL exports, supporting docs) mapped to audit section structure
Quality assurance reports: Manufacturing data, inspection results, and compliance checklists compiled into QA documentation
Legal case summaries: Discovery documents, depositions, and evidence mapped to case brief sections
Due diligence reports: Financial statements, market data, and risk assessments compiled for M&A transactions
Each of these verticals represents a separate go-to-market opportunity as the Report Builder matures.


## Stack
- Next.js 16 + Turbopack, TypeScript, Tailwind CSS
- Supabase (Postgres + RLS), `@supabase/supabase-js`
- `proxy.ts` (NOT middleware.ts — Next.js 16 pattern) for JWT auth
- `isomorphic-dompurify` via `components/SafeHtml.tsx` for XSS-safe HTML
- `config/brand.ts` — single file controls ALL branding (white-label ready)
- Deploy: `npx next build && npx vercel --prod`

## Auth
- JWT cookie: `boots-proposals-auth`
- `proxy.ts` protects all routes except `/p/*`, `/c/*`, `/login`, `/api/auth`
- `lib/supabase.ts`: `supabase` (anon) for public reads, `supabaseAdmin()` (service role) for writes

## Database Tables

### proposals
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | auto |
| slug | TEXT UNIQUE | set on publish |
| status | TEXT | draft/published/archived |
| project_name, client_name, subtitle, prepared_for | TEXT | |
| cover_footer_text, date, version | TEXT | |
| client_id | UUID FK→clients | nullable |
| images | JSONB | {cover?, architecture?, about?} |
| executive_summary | JSONB | {overview_paragraphs[], cards[]} |
| problem_section | JSONB | {title, paragraphs[]} |
| features | JSONB | {intro, items[{title,text}]} |
| architecture | JSONB | {intro, rows[{boxes[]}], note} |
| tech_stack | JSONB | [{name, role}] |
| timeline | JSONB | [{phase, title, duration, details[], completed?}] |
| pricing | JSONB | {intro, rows[{phase,includes,amount,note?}], total_label, total_amount, notes[]} |
| about_section | JSONB | {paragraphs[], stats[{number,label}]} |
| next_steps | JSONB | {steps[{title,text}], footer} |
| comparison | JSONB | nullable, {intro, rows[{capability,enterprise,boots}]} |
| created_at, updated_at | TIMESTAMPTZ | auto |

### contracts
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | auto |
| slug | TEXT UNIQUE | set on publish |
| status | TEXT | draft/sent/signed/active/completed/cancelled |
| client_id | UUID FK→clients | nullable |
| proposal_id | UUID FK→proposals | nullable |
| title, project_name, client_name, provider_name | TEXT | |
| effective_date | TEXT | |
| scope_description | TEXT | rich text |
| scope_deliverables | JSONB | string[] |
| payment_deposit, payment_prototype, payment_final | TEXT | default 50%/25%/25% |
| payment_methods, late_fee_terms | TEXT | |
| ip_option | TEXT | A/B/C |
| ip_details | TEXT | |
| revision_rounds | INT | default 2 |
| revision_rate | TEXT | default $150/hour |
| timeline_days | TEXT | |
| prototype_review_days | INT | default 5 |
| maintenance_tier | TEXT | none/basic/standard/premium |
| maintenance_rate | TEXT | |
| confidentiality_years | INT | default 2 |
| termination_notice_days | INT | default 14 |
| governing_state | TEXT | default Illinois |
| total_value, notes | TEXT | |
| signed_date | TEXT | nullable |
| created_at, updated_at | TIMESTAMPTZ | auto |

### clients
| Column | Type |
|--------|------|
| id | UUID PK |
| name, location, email, phone | TEXT |
| service_category | TEXT |
| notes | TEXT |
| status | TEXT (active/lead/archived) |
| created_at, updated_at | TIMESTAMPTZ |

### services
| Column | Type |
|--------|------|
| id | UUID PK |
| name, description, color | TEXT |
| sort_order | INT |
| active | BOOLEAN |
| created_at, updated_at | TIMESTAMPTZ |

## File Patterns

### API Route Pattern (CRUD)
```
app/api/{resource}/route.ts         → GET list, POST create
app/api/{resource}/[id]/route.ts    → GET one, PUT update, DELETE
app/api/{resource}/[id]/publish/route.ts → POST (generate slug, update status)
```
- All write routes use `supabaseAdmin()`
- All read routes (public) use `supabase`
- PUT strips: id, created_at, updated_at, slug, status

### Page Pattern
```
app/{resource}/page.tsx             → List page (client component, grid of cards)
app/{resource}/[id]/page.tsx        → Editor page (handles id='new' + existing)
app/{preview-route}/[id]/page.tsx   → Admin preview (client component)
app/{short}/[slug]/page.tsx         → Public view (server component + generateMetadata)
```

### Component Pattern
```
components/{Resource}Editor.tsx     → Tabbed form, save/preview/publish actions
components/{Resource}Renderer.tsx   → Print-ready view (used by preview + public pages)
components/{resource}-renderer.css  → Scoped styles + @media print rules
```

### Editor Pattern (client component)
- State: `useState<ResourceData>(emptyResource())`
- Load: `useEffect` fetches from `/api/{resource}/{id}` if id !== 'new'
- Save: `PUT /api/{resource}/{id}` or `POST /api/{resource}`
- Preview: `router.push(/{preview-route}/{id})`
- Publish: `POST /api/{resource}/{id}/publish` → shows public URL

### Proxy Matcher (proxy.ts)
All protected routes listed in `config.matcher`. Public: `/p/*`, `/c/*`, `/login`, `/api/auth`.

## Key Components
- `SafeHtml` — renders HTML strings safely via DOMPurify. Allowed: strong, em, br, span, a, b, i, ul, ol, li, p, div, h3, h4
- `PortalHeader` — tabs: proposals (home), clients, services, contracts
- `ProposalToolbar` — floating "Export PDF" button (sets document.title, calls window.print())
- `BRAND` (config/brand.ts) — all company strings, contract defaults, proposal defaults, metadata

## Type Pattern (lib/types.ts)
- `{Resource}Record` — full DB row (includes id, slug, status, timestamps)
- `{Resource}Data` — editor state (excludes id, slug, status, timestamps)
- `recordTo{Resource}()` — strips DB-only fields
- `{resource}ToRecord()` — prepares for DB insert
