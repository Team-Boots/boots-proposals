# Boots Portal — Project Context

> Read this file at session start instead of re-reading 15+ source files.
> Source: `/Users/agentboots/AI/services/boots-proposal-system/`
> Live: `boots-proposals.vercel.app`
> Supabase: `gqqzaphchpedaczatonq` (us-east-1)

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
