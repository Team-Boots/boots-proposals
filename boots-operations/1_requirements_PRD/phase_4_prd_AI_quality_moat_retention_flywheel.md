# Phase 4 PRD: AI Quality Moat + Retention Flywheel

**Status**: RETROACTIVE -- Documented after implementation
**Deployed**: February 12, 2026
**Commit**: `4a11038` (44 files, +2695/-569 lines)
**Tests**: 207/207 passing (no new test files added in Phase 4)
**Goal**: Differentiate the Boots Proposal System through AI quality that improves with usage, and build retention loops that make the product stickier over time.

---

## What Existed Before Phase 4

### Working (Phase 3 Complete)
- Landing page, signup, login with middleware protection
- Pricing tiers (Free, Starter, Professional, Enterprise)
- Stripe integration with webhooks
- Tier enforcement (proposals, contracts, members, clients)
- Usage tracking with upgrade prompts
- Billing management page
- Onboarding flow for new users
- Empty states and error boundaries
- 90+ integration tests, 207 total tests

### Gaps Addressed by Phase 4
- AI proposals were one-size-fits-all (same prompt regardless of project type)
- No way to create proposals without uploading a document or pasting notes
- No auto-save — users could lose work
- No version history — no way to recover from mistakes
- No org branding — all proposals used hardcoded Boots AI defaults
- No engagement analytics — no visibility into who viewed documents
- Basic view tracking (page load only, no duration or section-level data)

---

## Phase 4A: Auto-Save + Version History

**Goal**: Prevent data loss and enable recovery from mistakes.

### Database Schema (Migration 011)
**File**: `supabase/migrations/011_add_proposal_versions_and_auto_save.sql`

**New column on `proposals`**:
- `auto_saved_at` (timestamptz) — last auto-save timestamp

**New table `proposal_versions`**:
| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid | PK |
| `proposal_id` | uuid | FK → proposals |
| `org_id` | uuid | FK → organizations |
| `version_number` | int | Auto-incrementing per proposal |
| `data` | jsonb | Complete proposal snapshot (strips metadata) |
| `saved_by` | uuid | FK → auth.users |
| `save_type` | text | `auto`, `manual`, or `publish` |
| `created_at` | timestamptz | |

- RLS policies: org-scoped read/insert
- Unique constraint: `(proposal_id, version_number)`

### Auto-Save Hook
**File**: `lib/hooks/useAutoSave.ts` (128 lines)

- 5-second debounce (configurable)
- Deep JSON comparison to skip no-op saves
- Statuses: `idle` → `saving` → `saved` / `error`
- `saveNow()` function for manual immediate save
- Optional version creation (fire-and-forget POST)
- Returns `{ status, lastSavedAt, saveNow }`

### Version History UI
**File**: `components/ProposalEditor.tsx` (lines 136-171)

- Version list panel with restore button per version
- Shows version number, save type badge, relative timestamp
- Restore replaces current proposal state with snapshot data

### Auto-Save Status Indicator
**File**: `components/ProposalEditor.tsx` (lines 1080-1093)

- Saving: spinner + "Saving..."
- Saved: green checkmark + "Saved 2m ago"
- Error: red alert + "Save failed"

### API Endpoint
**File**: `app/api/proposals/[id]/versions/route.ts` (103 lines)

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/proposals/[id]/versions?limit=20&offset=0` | List versions (newest first) |
| POST | `/api/proposals/[id]/versions` | Create version snapshot |

**POST body**: `{ save_type: 'auto' | 'manual' | 'publish' }`
**GET response**: `{ versions: [...], total: number }`

---

## Phase 4B: Guided Input Wizard

**Goal**: Enable users without meeting notes or documents to create proposals through a conversational flow.

### Component
**File**: `components/ProposalWizard.tsx` (390 lines)

### Flow

**Step 0 — Entry Choice** ("How do you want to start?"):
- Upload a document → switches to file upload mode
- Paste meeting notes → switches to notes textarea
- Answer a few questions → proceeds to Step 1

**Step 1 — Project Type** (7 options):
| Type | Emoji | Slug |
|------|-------|------|
| Web Application | 🌐 | `web_app` |
| Mobile App | 📱 | `mobile_app` |
| AI & Automation | 🤖 | `ai_automation` |
| Marketing Campaign | 📣 | `marketing` |
| Consulting | 💼 | `consulting` |
| Design Project | 🎨 | `design` |
| Other | 📋 | `other` (shows custom text input) |

**Step 2 — Client Selection** (optional):
- Search-as-you-type from existing clients
- Client dropdown with location hints
- "Skip" button to proceed without client

**Step 3 — Project Description** (required):
- Dynamic placeholder text that changes by project type
- Character counter, minimum 1 character to proceed

**Step 4 — Budget & Timeline** (optional):
- Budget ranges: Under $5K, $5K-$15K, $15K-$50K, $50K+
- Timeline options: Under 1 month, 1-3 months, 3-6 months, 6+ months

**Step 5 — Review & Generate**:
- Summary card showing all collected data
- Gold "Generate Proposal" button
- Spinner during generation

### Data Output
Wizard compiles structured notes passed to the AI:
```
PROJECT TYPE: Web Application
CLIENT: Acme Corp
DESCRIPTION: Build a customer portal...
BUDGET RANGE: $15K - $50K
TIMELINE: 3 - 6 months
```

Calls `onGenerate(compiledNotes, projectType)` which triggers the job pipeline.

---

## Phase 4C: Dynamic Prompt Engine + Org Branding

**Goal**: Customize AI output per project type and inject org branding to replace hardcoded defaults.

### Dynamic System Prompt
**File**: `worker/src/handlers/generate-proposal.ts` (288 lines)

**Function**: `buildDynamicSystemPrompt(ctx: PromptContext)`

**Section Selection by Project Type**:
| Project Type | Sections Included | Section Renames |
|-------------|-------------------|-----------------|
| Web App / Mobile / AI / Other | All 10 | — |
| Marketing | 8 (no Architecture, no Tech Stack) | — |
| Consulting | 8 (no Architecture, no Tech Stack) | "Features" → "Approach" |
| Design | 9 (no Tech Stack) | "Architecture" → "Design System" |

**All 10 Sections**: Cover, Summary, Problem, Features, Architecture, Tech Stack, Timeline, Pricing, About, Next Steps

### Org Branding Schema
**File**: `lib/types.ts` — `OrgBranding` interface

Stored in `organizations.branding` (jsonb column):

```typescript
interface OrgBranding {
  companyName?: string;
  companyShort?: string;
  location?: string;
  tagline?: string;
  proposal?: {
    aboutParagraphs?: string[];        // 2 paragraphs for About section
    aboutStats?: Array<{ number: string; label: string }>;  // 4 stat cards
    nextStepsFooter?: string;          // Footer text below next steps
  };
  contract?: {
    providerName?: string;             // Legal entity name
    governingState?: string;           // Jurisdiction
    revisionRounds?: number;           // Default: 2
  };
}
```

**Default Values** (used when org has no branding):
- Company: "Boots On The Ground AI"
- About: 2 paragraphs describing Boots AI
- Stats: AI-First, IL-Local, 100% Builder-Owned, 24/7
- Next Steps: Review → Sign → Deposit → Kickoff
- Footer: "Boots On The Ground AI | Aurora, Illinois..."

### Branding Settings Page
**File**: `app/settings/branding/page.tsx` (387 lines)

Three sections:
1. **Company Identity** — name, short name, location, tagline
2. **Proposal Defaults** — about paragraphs (2 textareas), about stats (4 number/label pairs), proposal footer
3. **Contract Defaults** — provider name, governing state, revision rounds

Features: deep merge with defaults, strips empty strings on save, reset button, green toast on success.

**API**: `PATCH /api/org` with `{ branding: OrgBranding }` → updates `organizations.branding`

### Contract Generation
**File**: `worker/src/handlers/generate-contract.ts` (134 lines)

New job type `generate_contract` added in Migration 010. Reads `org_branding.contract` from payload for provider name, governing state, and revision rounds.

**Migration 010**: `supabase/migrations/010_add_generate_contract_job_type.sql`
- Adds `generate_contract` to `jobs_job_type_check` constraint
- Updates `claim_next_job()` RPC default types array

---

## Phase 4D: Starter Templates

**Goal**: Provide industry-specific starting points to speed up proposal creation.

### Database Schema

**Migration 012**: `supabase/migrations/012_add_template_industry_columns.sql`
- Adds `industry` (text), `project_type` (text), `sections_config` (jsonb) to `templates`

**Migration 013**: `supabase/migrations/013_add_system_templates_support.sql`
- Makes `org_id` nullable (allows system templates with no org)
- Adds `is_system` (boolean, default false)
- RLS policy: "Anyone can view system templates" (`is_system = true AND org_id IS NULL`)

### 6 Seeded System Templates

| Template | Industry | Project Type | Sections |
|----------|----------|-------------|----------|
| Web Application | technology | web_app | All 10 |
| Mobile App | technology | mobile_app | All 10 |
| AI & Automation | technology | ai_automation | All 10 |
| Marketing Campaign | marketing | marketing | 8 (no Architecture, Tech Stack) |
| Consulting Engagement | consulting | consulting | 8 (no Architecture, Tech Stack) |
| Design Project | design | design | 9 (no Tech Stack) |

Each template includes pre-filled `project_name`, `subtitle`, and `pricing` defaults.

### Template Loading
**Files**: `app/api/templates/route.ts` (79 lines), `components/ProposalEditor.tsx` (lines 186-191, 538-555)

- `GET /api/templates?type=proposal&include_system=true` returns org templates + system templates
- User selects template from dropdown → merges template data with current state (preserves client info, date, images)

---

## Phase 4E: Analytics Dashboard + Enhanced Tracking

**Goal**: Track document engagement to measure effectiveness and identify hot leads.

### Enhanced ViewTracker
**File**: `components/ViewTracker.tsx` (111 lines, expanded from 60)

New capabilities:
1. **30-second heartbeats** — PATCH `/api/track/[viewId]` with updated duration + sections viewed, `keepalive: true` for final beacon
2. **IntersectionObserver section tracking** — observes `[data-section]` elements at 0.3 threshold, builds array of viewed sections
3. **Device detection** — mobile/tablet/desktop from user agent
4. **Duration tracking** — elapsed time from page load, updated on each heartbeat

**Section attributes added to**: `components/ProposalRenderer.tsx` (10 `data-section` attributes: Cover, Summary, Problem, Features, Architecture, Tech Stack, Timeline, Pricing, About, Next Steps)

### Database Schema (Migration 014)
**File**: `supabase/migrations/014_enhance_page_views_analytics.sql`

**New columns on `page_views`**:
| Column | Type | Default |
|--------|------|---------|
| `duration_seconds` | int | 0 |
| `sections_viewed` | jsonb | `[]` |
| `device_type` | text | `''` |
| `country` | text | `''` (placeholder for future geo) |

**New indexes**:
- `idx_page_views_doc_date` on `(document_type, document_id, viewed_at DESC)`
- `idx_page_views_org_date` on `(org_id, viewed_at DESC)`

### Analytics Dashboard
**File**: `app/analytics/page.tsx` (264 lines)

**Top-level metric cards** (4):
1. Total Views (Eye icon)
2. Unique Viewers (Users icon) — by distinct `viewer_ip`
3. Avg. Time on Page (Clock icon) — formatted "2m 30s"
4. Most Viewed Document (BarChart icon) — slug of top doc

**Views Over Time** — bar chart with daily buckets, gold bars with hover

**Top Documents Table** — slug, type badge (blue/green/purple), views, avg duration

**Recent Views Table** (last 50) — document, masked IP (`192.168.***.*`), device icon, duration, sections count, date

**Filters**: Period (7d/30d/90d), document type (All/Proposals/Contracts/Reports), refresh button

### Analytics API
**File**: `app/api/analytics/route.ts` (110 lines)

| Method | Route | Params |
|--------|-------|--------|
| GET | `/api/analytics` | `period` (7d/30d/90d), `document_type` (optional) |

**Response shape**:
```typescript
{
  total_views: number,
  unique_viewers: number,
  avg_duration: number,
  views_by_day: Array<{ date: string, count: number }>,
  top_documents: Array<{ slug, type, views, avgDuration }>,
  recent_views: Array<{ id, document_type, slug, viewer_ip, device_type, duration_seconds, sections_viewed, viewed_at }>,
  period: string
}
```

**Privacy**: IPs masked — first 2 octets visible, last 2 replaced with `***`.

### Tracking API
**Files**: `app/api/track/route.ts` (66 lines), `app/api/track/[id]/route.ts` (32 lines)

| Method | Route | Purpose |
|--------|-------|---------|
| POST | `/api/track` | Create initial view record (public, no auth) |
| PATCH | `/api/track/[id]` | Update duration + sections (heartbeat) |

---

## Database Migrations Summary

| Migration | Name | Purpose |
|-----------|------|---------|
| 010 | `add_generate_contract_job_type` | New job type for contract generation |
| 011 | `add_proposal_versions_and_auto_save` | `proposal_versions` table + `auto_saved_at` column |
| 012 | `add_template_industry_columns` | `industry`, `project_type`, `sections_config` on templates |
| 013 | `add_system_templates_support` | Nullable `org_id`, `is_system` flag, 6 seeded templates |
| 014 | `enhance_page_views_analytics` | `duration_seconds`, `sections_viewed`, `device_type`, `country` on page_views |

---

## Key File Inventory

| Sub-Phase | File | Lines | Purpose |
|-----------|------|-------|---------|
| 4A | `lib/hooks/useAutoSave.ts` | 128 | Auto-save hook with debounce |
| 4A | `app/api/proposals/[id]/versions/route.ts` | 103 | Version history CRUD |
| 4B | `components/ProposalWizard.tsx` | 390 | 5-step guided wizard |
| 4C | `worker/src/handlers/generate-proposal.ts` | 288 | Dynamic prompt engine |
| 4C | `app/settings/branding/page.tsx` | 387 | Org branding settings UI |
| 4C | `worker/src/handlers/generate-contract.ts` | 134 | Contract generation handler |
| 4D | Migration 013 | — | 6 system templates seeded |
| 4D | `app/api/templates/route.ts` | 79 | Template API with system support |
| 4E | `components/ViewTracker.tsx` | 111 | Enhanced tracking (heartbeats + sections) |
| 4E | `app/analytics/page.tsx` | 264 | Analytics dashboard |
| 4E | `app/api/analytics/route.ts` | 110 | Analytics data API |
| 4E | `app/api/track/route.ts` | 66 | Public view creation |
| 4E | `app/api/track/[id]/route.ts` | 32 | Heartbeat updates |

---

## Worker Job Types (4 total after Phase 4)

1. `generate_proposal` — AI proposal generation (Phase 2)
2. `extract_text` — PDF/DOCX text extraction (Phase 2)
3. `parse_readme` — README parsing (Phase 2)
4. `generate_contract` — AI contract generation (Phase 4)

---

## Testing Infrastructure

> **IMPORTANT**: Phase 4 shipped WITHOUT tests. This section defines the required tests retroactively.
> All tests below must pass BEFORE any Phase 5 work begins.

### Framework & Tools
- **Unit/Integration**: vitest
- **Test location**: `__tests__/` mirroring source structure, `worker/__tests__/` for worker
- **Run command**: `npm test` (app), `cd worker && npm test` (worker)
- **Verbose run**: `npm test -- --reporter=verbose`
- **Single file run**: `npm test -- __tests__/[path].test.ts`

### Test Rules (Must Follow)
1. Every new source file with logic gets a corresponding test file
2. Tests are written IN THE SAME STEP as the feature, not after
3. Every test file must include: happy path, error case, edge case (minimum)
4. Tests must pass before moving to the next task
5. No `.skip()` or `.todo()` without a written justification in a comment
6. After writing tests, run them and show the output
7. **NEW RULE**: No commit/push unless all tests pass, BUG_TRACKER.md reviewed, and user signoff obtained

### Test File Naming Convention
```
Source: lib/hooks/useAutoSave.ts         -> Test: __tests__/lib/useAutoSave.test.ts
Source: app/api/proposals/[id]/versions/ -> Test: __tests__/api/proposals/versions.test.ts
Source: components/ProposalWizard.tsx    -> Test: __tests__/components/ProposalWizard.test.tsx
Source: app/api/analytics/route.ts      -> Test: __tests__/api/analytics.test.ts
Source: app/api/track/route.ts          -> Test: __tests__/api/track.test.ts
Source: app/settings/branding/page.tsx   -> Test: __tests__/pages/branding.test.tsx
Source: app/api/templates/route.ts       -> Test: __tests__/api/templates.test.ts
Worker: worker/src/handlers/generate-contract.ts -> Test: worker/__tests__/unit/handlers/generate-contract.test.ts
```

### Phase 4 Test Counts
- Phase 4A: 14 tests (7 useAutoSave + 7 versions API)
- Phase 4B: 8 tests (ProposalWizard component)
- Phase 4C: 17 tests (6 dynamic prompt + 5 branding + 6 generate-contract)
- Phase 4D: 5 tests (templates API)
- Phase 4E: 11 tests (6 analytics API + 5 track API)
- **Phase 4 Total: 55 new tests**

---

## Phase 4A Tests — Auto-Save + Version History

### useAutoSave Hook

**Tests required** (`__tests__/lib/useAutoSave.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | Triggers save after debounce delay when data changes | unit |
| 2 | Skips save when data has not changed (deep equality check) | unit |
| 3 | saveNow() fires immediately, bypassing debounce | unit |
| 4 | Sets status to 'saving' during save, 'saved' on success | unit |
| 5 | Sets status to 'error' when save fails | unit |
| 6 | Updates lastSavedAt timestamp on successful save | unit |
| 7 | Creates version via POST when createVersions is true | unit |

### Version History API

**Tests required** (`__tests__/api/proposals/versions.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | GET returns paginated versions sorted by version_number DESC | unit |
| 2 | GET returns empty array for proposal with no versions | unit |
| 3 | GET returns 401 without session | unit |
| 4 | POST creates version with auto-incrementing version_number | unit |
| 5 | POST with save_type 'auto' updates proposals.auto_saved_at | unit |
| 6 | POST returns 404 for non-existent proposal | unit |
| 7 | POST returns 401 without session | unit |

### Phase 4A Exit Criteria
- [ ] Auto-save debounce and deep comparison tested
- [ ] Version API handles auth, pagination, and all save types
- [ ] `npm test -- __tests__/lib/useAutoSave.test.ts` passes
- [ ] `npm test -- __tests__/api/proposals/versions.test.ts` passes

### Phase 4A Claude Code Prompts

**Step 1 prompt:**
```
BUILD TESTS: useAutoSave hook

Source file: lib/hooks/useAutoSave.ts (128 lines)
Test file: __tests__/lib/useAutoSave.test.ts

Test requirements:
1. Triggers save after debounce delay when data changes
2. Skips save when data has not changed (deep equality check)
3. saveNow() fires immediately, bypassing debounce
4. Sets status to 'saving' during save, 'saved' on success
5. Sets status to 'error' when save fails
6. Updates lastSavedAt timestamp on successful save
7. Creates version via POST when createVersions is true

Mock: fetch calls to /api/proposals and /api/proposals/[id]/versions
Use: @testing-library/react renderHook, vi.useFakeTimers for debounce

After building, run `npm test -- __tests__/lib/useAutoSave.test.ts --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

**Step 2 prompt:**
```
BUILD TESTS: Version History API

Source file: app/api/proposals/[id]/versions/route.ts (103 lines)
Test file: __tests__/api/proposals/versions.test.ts

Test requirements:
1. GET returns paginated versions sorted by version_number DESC
2. GET returns empty array for proposal with no versions
3. GET returns 401 without session
4. POST creates version with auto-incrementing version_number
5. POST with save_type 'auto' updates proposals.auto_saved_at
6. POST returns 404 for non-existent proposal
7. POST returns 401 without session

Mock: requireSession(), Supabase client (from, select, insert, update)
Pattern: Follow existing test pattern in __tests__/unit/api/generate-proposal.test.ts

After building, run `npm test -- __tests__/api/proposals/versions.test.ts --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

---

## Phase 4B Tests — Guided Input Wizard

### ProposalWizard Component

**Tests required** (`__tests__/components/ProposalWizard.test.tsx`):
| # | Test Case | Type |
|---|---|---|
| 1 | Step 0 renders three entry choices (upload, paste, wizard) | unit |
| 2 | Clicking "Answer a few questions" advances to Step 1 | unit |
| 3 | Step 1 renders all 7 project type options | unit |
| 4 | Selecting "Other" in Step 1 shows custom text input | unit |
| 5 | Step 2 client search shows matching clients from props | unit |
| 6 | Step 3 Continue button disabled when description is empty | unit |
| 7 | Step 5 review card displays all collected wizard data | unit |
| 8 | Generate button calls onGenerate with compiled notes string | unit |

### Phase 4B Exit Criteria
- [ ] All 5 wizard steps render correctly
- [ ] Validation gates prevent empty submissions
- [ ] Data compilation produces correct structured notes
- [ ] `npm test -- __tests__/components/ProposalWizard.test.tsx` passes

### Phase 4B Claude Code Prompt

```
BUILD TESTS: ProposalWizard component

Source file: components/ProposalWizard.tsx (390 lines)
Test file: __tests__/components/ProposalWizard.test.tsx

Test requirements:
1. Step 0 renders three entry choices (upload, paste, wizard)
2. Clicking "Answer a few questions" advances to Step 1
3. Step 1 renders all 7 project type options
4. Selecting "Other" in Step 1 shows custom text input
5. Step 2 client search shows matching clients from props
6. Step 3 Continue button disabled when description is empty
7. Step 5 review card displays all collected wizard data
8. Generate button calls onGenerate with compiled notes string

Mock: onGenerate callback, onUpload callback, onPaste callback
Props: clients array with test data
Use: @testing-library/react render, fireEvent, screen

After building, run `npm test -- __tests__/components/ProposalWizard.test.tsx --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

---

## Phase 4C Tests — Dynamic Prompt Engine + Branding

### Dynamic Prompt Engine (Worker)

**Tests required** (`worker/__tests__/unit/handlers/dynamic-prompt.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | Web App project type includes all 10 sections | unit |
| 2 | Marketing project type excludes Architecture and Tech Stack (8 sections) | unit |
| 3 | Consulting project type renames Features to Approach | unit |
| 4 | Design project type renames Architecture to Design System | unit |
| 5 | Org branding overrides default company name in prompt | unit |
| 6 | Missing org branding falls back to Boots AI defaults | unit |

### Branding Settings Page

**Tests required** (`__tests__/pages/branding.test.tsx`):
| # | Test Case | Type |
|---|---|---|
| 1 | Renders all three sections (Identity, Proposal, Contract) | unit |
| 2 | Loads existing branding data from org on mount | unit |
| 3 | Save button sends PATCH /api/org with branding payload | unit |
| 4 | Reset button clears all fields | unit |
| 5 | Strips empty strings from saved data | unit |

### Contract Generation Handler (Worker)

**Tests required** (`worker/__tests__/unit/handlers/generate-contract.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | Calls Anthropic API with contract system prompt | unit |
| 2 | Injects org branding (provider name, governing state) into prompt | unit |
| 3 | Returns parsed contract JSON on success | unit |
| 4 | Handles missing proposal_id gracefully | unit |
| 5 | Respects job cancellation (kill switch level 3) | unit |
| 6 | Handles malformed Anthropic response (non-JSON) | unit |

### Phase 4C Exit Criteria
- [ ] Dynamic prompt correctly selects sections by project type
- [ ] Branding injection and defaults fallback tested
- [ ] Contract handler follows same patterns as generate-proposal handler
- [ ] `cd worker && npm test -- __tests__/unit/handlers/dynamic-prompt.test.ts` passes
- [ ] `npm test -- __tests__/pages/branding.test.tsx` passes
- [ ] `cd worker && npm test -- __tests__/unit/handlers/generate-contract.test.ts` passes

### Phase 4C Claude Code Prompts

**Step 1 prompt:**
```
BUILD TESTS: Dynamic prompt engine (buildDynamicSystemPrompt)

Source file: worker/src/handlers/generate-proposal.ts (function buildDynamicSystemPrompt, ~lines 74-219)
Test file: worker/__tests__/unit/handlers/dynamic-prompt.test.ts

Test requirements:
1. Web App project type includes all 10 sections
2. Marketing project type excludes Architecture and Tech Stack (8 sections)
3. Consulting project type renames Features to Approach
4. Design project type renames Architecture to Design System
5. Org branding overrides default company name in prompt
6. Missing org branding falls back to Boots AI defaults

Note: You may need to export buildDynamicSystemPrompt from the handler file for testing.
No mocks needed — this is pure function logic.

After building, run `cd worker && npm test -- __tests__/unit/handlers/dynamic-prompt.test.ts --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

**Step 2 prompt:**
```
BUILD TESTS: Branding settings page

Source file: app/settings/branding/page.tsx (387 lines)
Test file: __tests__/pages/branding.test.tsx

Test requirements:
1. Renders all three sections (Identity, Proposal, Contract)
2. Loads existing branding data from org on mount
3. Save button sends PATCH /api/org with branding payload
4. Reset button clears all fields
5. Strips empty strings from saved data

Mock: fetch calls to /api/org (GET and PATCH), useRouter
Pattern: Follow existing test pattern in __tests__/pages/billing.test.tsx

After building, run `npm test -- __tests__/pages/branding.test.tsx --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

**Step 3 prompt:**
```
BUILD TESTS: Contract generation handler

Source file: worker/src/handlers/generate-contract.ts (134 lines)
Test file: worker/__tests__/unit/handlers/generate-contract.test.ts

Test requirements:
1. Calls Anthropic API with contract system prompt
2. Injects org branding (provider name, governing state) into prompt
3. Returns parsed contract JSON on success
4. Handles missing proposal_id gracefully
5. Respects job cancellation (kill switch level 3)
6. Handles malformed Anthropic response (non-JSON)

Mock: Anthropic client, Supabase client
Pattern: Follow existing test pattern in worker/__tests__/unit/handlers/generate-proposal.test.ts

After building, run `cd worker && npm test -- __tests__/unit/handlers/generate-contract.test.ts --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

---

## Phase 4D Tests — Starter Templates

### Templates API

**Tests required** (`__tests__/api/templates.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | GET returns org templates filtered by org_id | unit |
| 2 | GET with include_system=true returns org templates + system templates | unit |
| 3 | GET with include_system=false excludes system templates | unit |
| 4 | GET returns 401 without session | unit |
| 5 | POST creates template scoped to authenticated org | unit |

### Phase 4D Exit Criteria
- [ ] System templates (org_id=NULL) included/excluded based on query param
- [ ] Org isolation enforced on template creation
- [ ] `npm test -- __tests__/api/templates.test.ts` passes

### Phase 4D Claude Code Prompt

```
BUILD TESTS: Templates API with system template support

Source file: app/api/templates/route.ts (79 lines)
Test file: __tests__/api/templates.test.ts

Test requirements:
1. GET returns org templates filtered by org_id
2. GET with include_system=true returns org templates + system templates
3. GET with include_system=false excludes system templates
4. GET returns 401 without session
5. POST creates template scoped to authenticated org

Mock: requireSession(), Supabase client
Note: System templates have is_system=true and org_id=NULL
Pattern: Follow existing test pattern in __tests__/unit/api/generate-proposal.test.ts

After building, run `npm test -- __tests__/api/templates.test.ts --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

---

## Phase 4E Tests — Analytics + Tracking

### Analytics API

**Tests required** (`__tests__/api/analytics.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | GET returns metrics for default 30d period | unit |
| 2 | GET with period=7d filters to last 7 days | unit |
| 3 | GET with document_type=proposal filters by type | unit |
| 4 | IP masking hides last 2 octets (192.168.x.x → 192.168.***.*) | unit |
| 5 | GET returns 401 without session | unit |
| 6 | GET returns zero metrics when no page_views exist | unit |

### Track API

**Tests required** (`__tests__/api/track.test.ts`):
| # | Test Case | Type |
|---|---|---|
| 1 | POST creates page_view record without auth (public) | unit |
| 2 | POST includes document_type, document_id, referrer, user_agent | unit |
| 3 | PATCH updates duration_seconds on existing view | unit |
| 4 | PATCH updates sections_viewed array on existing view | unit |
| 5 | PATCH returns 404 for non-existent view ID | unit |

### Phase 4E Exit Criteria
- [ ] Analytics API handles period and document_type filters
- [ ] IP masking verified in response data
- [ ] Track API allows public access (no auth required)
- [ ] Heartbeat updates (PATCH) increment duration correctly
- [ ] `npm test -- __tests__/api/analytics.test.ts` passes
- [ ] `npm test -- __tests__/api/track.test.ts` passes

### Phase 4E Claude Code Prompts

**Step 1 prompt:**
```
BUILD TESTS: Analytics API

Source file: app/api/analytics/route.ts (110 lines)
Test file: __tests__/api/analytics.test.ts

Test requirements:
1. GET returns metrics for default 30d period
2. GET with period=7d filters to last 7 days
3. GET with document_type=proposal filters by type
4. IP masking hides last 2 octets (192.168.x.x → 192.168.***.*)
5. GET returns 401 without session
6. GET returns zero metrics when no page_views exist

Mock: requireSession(), Supabase client
Pattern: Follow existing test pattern in __tests__/unit/api/generate-proposal.test.ts

After building, run `npm test -- __tests__/api/analytics.test.ts --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

**Step 2 prompt:**
```
BUILD TESTS: Track API (view creation + heartbeat)

Source files: app/api/track/route.ts (66 lines), app/api/track/[id]/route.ts (32 lines)
Test file: __tests__/api/track.test.ts

Test requirements:
1. POST creates page_view record without auth (public)
2. POST includes document_type, document_id, referrer, user_agent
3. PATCH updates duration_seconds on existing view
4. PATCH updates sections_viewed array on existing view
5. PATCH returns 404 for non-existent view ID

Mock: Supabase client (no auth mock needed — track API is public)
Note: This API does NOT require authentication — it's called from public preview pages

After building, run `npm test -- __tests__/api/track.test.ts --reporter=verbose`
Show me results. Do not proceed until all tests pass.
```

---

## Phase 4 Final Checkpoint

**Phase checkpoint prompt:**
```
Phase 4 testing is complete. Run the full test suite:

cd worker && npm test -- --reporter=verbose
cd .. && npm test -- --reporter=verbose

Show me:
1. Total tests, passed, failed (both worker and app)
2. Any failures with file paths
3. List of all test files and how many tests each has
4. Confirm no regressions in existing 207 tests

Do not start Phase 5 until everything passes.
```

### Phase 4 Test Deliverables (55 new tests)
- [ ] `__tests__/lib/useAutoSave.test.ts` — 7 tests, all passing
- [ ] `__tests__/api/proposals/versions.test.ts` — 7 tests, all passing
- [ ] `__tests__/components/ProposalWizard.test.tsx` — 8 tests, all passing
- [ ] `worker/__tests__/unit/handlers/dynamic-prompt.test.ts` — 6 tests, all passing
- [ ] `__tests__/pages/branding.test.tsx` — 5 tests, all passing
- [ ] `worker/__tests__/unit/handlers/generate-contract.test.ts` — 6 tests, all passing
- [ ] `__tests__/api/templates.test.ts` — 5 tests, all passing
- [ ] `__tests__/api/analytics.test.ts` — 6 tests, all passing
- [ ] `__tests__/api/track.test.ts` — 5 tests, all passing
- [ ] Full suite passes: `npm test` returns 0 exit code (262+ total)
- [ ] Worker suite passes: `cd worker && npm test` returns 0 exit code
- [ ] No regressions in existing 207 app tests or 39 worker tests

### Definition of Done
```
[ ] All 55 Phase 4 tests are written and passing
[ ] All 207 existing app tests still pass
[ ] All 39 existing worker tests still pass
[ ] `npx tsc --noEmit` passes (TypeScript clean)
[ ] BUG_TRACKER.md reviewed and updated
[ ] User signoff obtained
[ ] No .skip() or .todo() tests without justification
```

---

## Deployment Notes

- **Fly.io worker**: `cd worker && npm run build && fly deploy` (secrets already set)
- **Vercel frontend**: Auto-deploys from `main` branch pushes
- **Supabase migrations**: Applied via Supabase MCP `apply_migration`
- **Production URL**: https://boots-proposals.vercel.app

---

## Out of Scope (Phase 5+)

1. Custom domains / white-label branding
2. API key generation and external API access
3. Team invitations with email
4. SSO / OAuth providers beyond email
5. PDF export
6. Advanced analytics (funnel analysis, conversion tracking)
7. A/B testing of proposal sections
8. AI-powered proposal scoring/recommendations
9. Polling vs Push (Supabase Realtime) - this is the correct long term solution.  Polling now at current scale (single-digit concurrent users) is fine and far simpler to debug.  When to fix is 500+ concurrent users - defer to Phase 6.
10. No Queue = Fragile Job Handling — ⚠️ Partially agree:  The feedback correctly identifies that we have no retry/backoff logic. If Anthropic rate-limits or the worker crashes mid-job, the job just stays running forever. However, I'd disagree with jumping to Inngest/Trigger.dev right now. Instead, I'd do two simpler things first:  Do include 1.  Add retry_count and max_retries columns to jobs, with exponential backoff in the worker.  2.  Add a stale job reaper — a cron that marks running jobs older than 5 minutes as failed so they can be retried
11. Missing Observability / AI Cost Tracking — ✅ Strongly agree:  This is probably the most actionable gap. We already have actual_tokens and cost columns on the jobs table but we're not writing to them. The worker has access to response.usage.input_tokens and response.usage.output_tokens from the Claude API response. Writing those values is a ~10 line change in the worker. High value, low effort.
12. No Caching Layer (Redis/Upstash) — ❌ Disagree for now:  At our current scale, Supabase handles template queries in single-digit milliseconds. Adding Redis introduces another service to manage, another failure point, and another cost. The "when to fix" guidance is right — this is an enterprise-scale concern.
13. Architecture Grade — Fair and accurate:  The revised grades (post-Phase 3/4) bump from B+/B to A-/A in most categories. The remaining B in Observability is correct — we track page views but not AI costs. The suggestion to fix the cost tracking gap before enterprise is the right prioritization.
14. Worker Region Mismatch — ✅ Agree, easy win:  Moving the Fly.io worker from ord (Chicago) to iad (Virginia) to match Supabase and Vercel is a 5-minute fix for ~30ms latency reduction on every poll and DB write. No reason not to do this. Just fly regions set iad in the fly.toml and redeploy.



# Phase 4 Testing:  

1.  Create Proposal - errors on timeSession expired:  logout and try again.



# Phase 5 Features: Priority Recommendations — ✅ 


1.  Ship and get feedback → ✅ already deployed
2.  Add job retry logic → actionable
3.  Add AI cost tracking → actionable (10-line fix)
4.  Move worker to iad → 5-minute fix
5.  Add test strategy and conduct E2E testing on Phase 4.  Nothing works in this phase right now when attempting to generate proposals.  Everything times out.  
6.  Header Order should be Services > Clients > Proposals > Contracts > Reports
    ### WHY?  
    ### 1. Because you cannot create a proposal from scratch when the client has been added first.  Even though right now it does allow you to + add client in the new proposal screen it does not save.  
    ### 2. You cannot create a client if you do not have any services added.  This is not a good user experience.  
7.  System should include smart intelligence that guides the user on how to use the tool.  Unlike most tools out there, the user has to read documentation and figure it out on their own.  Not Boots style.  We want to keep our users happy and retain them.  Simple. Easy. Fast. 
8.  Allow user to + service inside the create or modify client screen when the service doesn't already exist.  Similiar to how create a proposal where user selects client and one doesn't already exist.  
