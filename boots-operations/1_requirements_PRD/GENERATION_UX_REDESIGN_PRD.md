# Generation UX Redesign PRD

**Author:** Damara Carlentine + Claude
**Date:** 2026-02-28
**Updated:** 2026-03-01 (Damara review feedback incorporated — all 15 items resolved)
**Status:** Draft — Pending Final Approval
**Priority:** P0 — This determines whether Boots Proposal AI survives
**Target Users:** Freelancers and consultants

---

## 1. Why This Exists

The current generation experience is fragmented. Users see 3+ ways to create a proposal, two of which overlap. The chat widget blurs support and generation. The wizard collects generic data (industry, budget range) when it should leverage what Boots already knows. The rendered output is hardcoded to Boots branding — no white-labeling. The org_brain knowledge base (services, pricing, voice, case studies) is completely ignored by the standard generation path.

**The result:** Users don't know where to start, the AI asks questions it should already know, and the output doesn't feel like "their" tool. We look like a wrapper.

**What we need:** One clear entry point, smart AI that leads the conversation with industry knowledge, visible agent orchestration that proves the intelligence, and branded output that feels like the user's own business.

---

## 2. Goals

1. **One entry point per document type.** "New Proposal" -> card selector. "New Contract" -> card selector. No duplicates.
2. **Smart conversations.** Boots knows the user's industry, services, past clients, and tone from org_brain + client_intelligence. It tells the user what it needs, not the other way around.
3. **Notes to Proposal.** Paste messy notes, meeting transcripts, brain dumps. Boots structures them and generates. Nobody else does this well.
4. **Agent to Proposal (split-screen).** The wow feature. Left panel: agent working in real time. Right panel: proposal taking shape. User watches the intelligence happen — like watching Claude Code work. **Ships as a separate feature after A-D deploy.**
5. **Branding applied to output.** Logo, colors, company name on the rendered proposal/contract. The public link looks like the user's business, not ours.
6. **Support widget = support only.** The floating Boots bubble helps navigate, answers questions, never generates documents.

## 3. Non-Goals

- Doc/PDF to Proposal (deferred — prompt injection risk, not needed for freelancer audience)
- Voice to Proposal (future wow feature, after this ships)
- Template library (replaced by AI-generated output personalized via org_brain)
- Mobile-responsive generation flows (desktop-first for pilot)

---

## 4. User Flows

### 4A. New Proposal — Entry Point

**Trigger:** User clicks "New Proposal" from proposals list page OR header nav.

**Screen:** Full-width page with Boots greeting + 3 cards + escape hatch:

```
+-------------------------------------------------------+
| Boots: "Hey [Name]! Let's build your proposal."       |
|                                                       |
| +----------------+ +----------------+ +--------------+|
| | Chat to        | | Notes to       | | Agent to     ||
| | Proposal       | | Proposal       | | Proposal     ||
| |                | |                | |              ||
| | I'll ask smart | | Paste your     | | Watch AI     ||
| | questions and  | | notes, meeting | | research,    ||
| | build it for   | | recap, or brain| | strategize,  ||
| | you            | | dump — I'll do | | and draft in ||
| |                | | the rest       | | real time    ||
| +----------------+ +----------------+ +--------------+|
|                                                       |
| Or type anything to Boots... [->]                     |
|                                                       |
| Skip to blank editor                                  |
+-------------------------------------------------------+
```

The text input at the bottom is a catch-all — if a user just starts typing without picking a card, Boots auto-routes them to Chat to Proposal.

**"Skip to blank editor"** — small text link below the cards (not a card). Routes to `/proposals/editor` creating a new empty proposal record. For power users who want to skip AI and write manually.

**Progress indicator:** 5 dots at the bottom showing the phase: Getting Started > Details > Scope > Pricing > Generate. Visible throughout Chat and Notes flows. **Not shown on Agent to Proposal** — the split-screen has its own progress bar (see 4D).

**First-time user (empty org_brain):** Before the cards, Boots shows an inline banner:

> "I don't know your services yet. Want to set that up first? [Go to Train the Brain] Or just tell me about this project and I'll work with what you give me."
> Two paths, no blocking. User can proceed without org_brain — Boots will ask more questions to compensate.

**Post-signup website scrape (stub):** After signup, if the user provided a website URL during onboarding, silently queue a `scrape_website` background job to extract services, about text, and contact info, then pre-populate org_brain. This is a stub spec — the job type and handler will be built in a future phase. The goal is that by the time a user reaches "New Proposal" for the first time, Boots already has context.

### 4B. Chat to Proposal — Smart Conversation

**Key principle:** Boots leads. It already knows the user's industry, services, and past clients from org_brain + client_intelligence. It doesn't ask what it already knows.

**Generation backend:** Chat to Proposal uses the **existing Node.js worker** (`generate_proposal` job type via `/api/generate-proposal`). The chat conversation collects structured data through conversation, then submits the extracted payload to the worker for Claude generation. This is NOT the boots-brain Python pipeline — that is exclusively for Agent to Proposal.

**Opening move depends on what Boots knows:**

If org_brain has services:

> "I see you offer [Web Design, Brand Strategy, SEO]. Who's this proposal for?"

If org_brain is empty (new user):

> "What kind of work do you do? That'll help me ask the right questions."

**Conversation flow (adaptive, not rigid):**

1. **Client identification** — Who is this for? (Name, company) If client exists in client_intelligence, Boots says: "I've worked with [Client] before — last project was [Project Name]. Same type of work?"
2. **Scope definition** — What are we building? Boots suggests scope based on the user's services + industry knowledge. "For a web redesign, I typically include: discovery, wireframes, design, development, and launch support. Sound right, or do you want to adjust?"
3. **Requirements/deliverables** — Boots proposes deliverables based on project type. User confirms or modifies.
4. **Timeline + budget** — Boots suggests based on project type and past proposals for similar work. "Your last web redesign for [Previous Client] was $15K over 8 weeks. Similar scope here?"
5. **Confirmation** — Summary card showing everything collected. User confirms -> generate.

**Data collected (superset of current wizard):**

- client_name (NEW — wizard doesn't collect this)
- client_company
- project_name
- project_type
- services (array, from org_brain service catalog)
- scope_description
- deliverables (array)
- budget_range or specific_amount
- timeline
- special_requirements (free text)
- tone (pulled silently from org_brain voice settings — see Section 6D)

**Technical:** Uses `/api/chat` route with enhanced system prompt that includes org_brain context + client_intelligence history. Extraction schema expanded to capture all fields above. On confirmation, extracted data is sent to `/api/generate-proposal` which creates a worker job.

**Conversation draft persistence:** Conversation state saved to localStorage keyed by a session ID. If user returns within 24 hours, Boots asks: "Want to pick up where you left off?" Not a DB draft — lightweight for pilot.

### 4C. Notes to Proposal

**Entry:** User clicks "Notes to Proposal" card.

**Screen:** Large textarea (full width, ~300px tall) with placeholder: "Paste your meeting notes, brain dump, or project description here. I'll find the details and build your proposal."

**Below textarea:** "Generate" button (disabled until text is present).

**Flow (conversational — quality first):**

1. User pastes notes (meeting recap, email thread, brain dump, bullet points — any format)
2. Clicks Generate
3. Boots processes notes with a specialized prompt that extracts: client name, project type, scope, deliverables, budget mentions, timeline mentions, requirements
4. **Review step:** Boots shows what it extracted in an **editable form** (see 4C.1 below). "Here's what I found in your notes. Anything I should change?"
5. If critical info is missing (e.g., no client name found), Boots asks clarifying questions conversationally — 2-3 targeted follow-ups, not the full wizard flow. Quality over speed.
6. User confirms -> generate (via existing Node.js worker, same as Chat to Proposal)

**Why this wins:** Freelancers come out of discovery calls with messy notes. They don't want to re-enter data into a form. Paste and go. Nobody does this well — most tools make you fill out fields manually.

#### 4C.1. Review Step — Editable Summary Form

The review step renders as a **labeled form with editable fields**, not a prose summary:

```
+-------------------------------------------------------+
| Here's what I found. Edit anything, then confirm.     |
|                                                       |
| Client Name     [ Acme Corp              ]            |
| Client Company  [ Acme Holdings LLC      ]            |
| Project Name    [ Website Redesign       ]            |
| Project Type    [ Web Development    v   ] (dropdown) |
| Services        [ Web Design ] [ SEO ] [+ Add]       |
| Scope           [ Full redesign of       ]            |
|                 [ corporate website...   ] (textarea) |
| Deliverables    [ Wireframes        ] [x]             |
|                 [ Design mockups    ] [x]             |
|                 [ Development       ] [x]             |
|                 [+ Add deliverable]                   |
| Budget          [ $15,000                ]            |
| Timeline        [ 8 weeks               ]            |
| Special Notes   [ Must integrate with... ] (textarea) |
| Tone            [ Professional       v   ] (readonly) |
|                                                       |
| [ Looks Good — Generate ]    [ Back to Notes ]        |
+-------------------------------------------------------+
```

**Field behaviors:**

- Text fields: editable text inputs, pre-filled with extracted values
- Empty/null fields: show placeholder "Not found — add if needed" in gray
- Array fields (services, deliverables): pill/chip UI with [x] to remove, [+ Add] to add
- Dropdown fields (project type, tone): select from known values
- User can clear any field (it becomes optional in generation)
- "Back to Notes" returns to the textarea with original text preserved

### 4D. Agent to Proposal — Split-Screen Orchestration

**Status: Ships as a separate feature after Phases A-D deploy.** The boots-brain Python pipeline (Tasks 8-11) frontend wiring is a prerequisite. This section documents the target design for that future phase.

**Entry:** User clicks "Agent to Proposal" card.

**Pre-flight:** Minimal input form:

- Client name/company (autocomplete from existing clients — if new name typed, `client_intelligence` record is created automatically when the proposal completes, same pattern as BUG-P6-01)
- Optional: prospect website URL (for research agent)
- Optional: deal context (1-2 sentences)
- "Launch Agent" button

**Split-screen layout:**

```
+---------------------------+---------------------------+
| AGENT ACTIVITY            | PROPOSAL PREVIEW          |
|                           |                           |
| [Research Agent]          | Cover Page                |
|   Analyzing prospect      | +-----------------------+ |
|   website...              | | [Client Name]         | |
|                           | | [Project Name]        | |
| [Strategy Agent]          | | Prepared by [Company] | |
|   Building approach based | +-----------------------+ |
|   on client intel...      |                           |
|                           | Executive Summary         |
| [Writer Agent]            |   [text appearing as      |
|   Drafting executive      |    agent writes...]       |
|   summary...              |                           |
|                           | Problem Statement         |
| [Review Agent]            |   [sections populate as   |
|   Checking quality gates...|   agents complete work]  |
|                           |                           |
+---------------------------+---------------------------+
| Progress: =====[##########]===== 4/5 agents complete  |
+-------------------------------------------------------+
```

**Left panel:** Real-time agent activity feed. Each agent gets a colored card with status (working/complete/error). Messages stream in as agents work. Shows: Researcher, Scout, Strategist, Writer, Reviewer — same agents as current `/generate` but in a better layout.

**Right panel:** Live proposal preview that populates section-by-section as agents complete their work. User watches the proposal materialize. Sections appear grayed/skeleton until the writer fills them in.

**Progress:** The split-screen uses its own progress bar at the bottom showing agent completion (e.g., "4/5 agents complete"). The 5-dot progress indicator used in Chat and Notes flows is **not shown** on Agent to Proposal — different UX paradigm.

**On completion:** "Open in Editor" button. The preview becomes the starting point for the full ProposalEditor where user can refine.

**Technical:** This is a redesign of the current `/generate` page. Uses the same boots-brain Python pipeline (brain_status flow). The split-screen is a frontend layout change — the backend agent orchestration already works. Architecture supports future Contract generation via agent orchestration (same pipeline, different output format).

### 4E. Contract Flows

**New Contract** -> 2 cards:

| Card                  | Flow                                                                                                                                                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Chat to Contract**  | Same smart conversation pattern as Chat to Proposal, adapted for contract fields (parties, scope, deliverables, payment terms, IP, legal defaults). Uses enhanced extraction with org_brain context. |
| **Notes to Contract** | Paste notes -> extract contract terms -> review (editable form, same pattern as 4C.1) -> generate                                                                                                    |

Agent to Contract is not in scope for this phase. Architecture supports it for a future phase — same agent pipeline, different output format and extraction schema.

**"Skip to blank editor"** link also present below contract cards, routing to `/contracts/editor`.

### 4F. Support Widget

**Current:** Floating Boots bubble, opens chat panel that can generate proposals/contracts.

**New behavior:**

- Label: "Boots Support" (visible in header of chat panel)
- System prompt: Help and navigation only. Never generates documents.
- If user asks to generate: "Sure! Head to Proposals -> New Proposal and I'll help you build it there. Want me to take you there?" with a link.
- Still uses `/api/chat` but with `mode: 'support'` and a restricted system prompt.

---

## 5. Branding System

### 5A. Image Requirements (Global Standard)

All image inputs across the platform share the same validation rules:

| Constraint                 | Value                                          |
| -------------------------- | ---------------------------------------------- |
| **Accepted formats**       | PNG, JPG/JPEG only                             |
| **Max file size**          | 2 MB                                           |
| **SVG excluded**           | XSS vector in rendered HTML — not allowed      |
| **Max display height**     | 80px on proposal/contract cover pages          |
| **Aspect ratio**           | Preserved (never stretched/distorted)          |
| **Recommended dimensions** | 400x100px for logos, 400x400px for team photos |

**Validation behavior:** Client-side validation on file type + size before upload. If validation fails, inline error message below the input: "Only PNG and JPG files under 2MB are accepted."

**Where this applies:**

1. **Settings -> Branding -> Logo upload** (file upload to Supabase Storage)
2. **ProposalEditor -> Cover tab -> "Hero Image URL"** (`data.images.cover`)
3. **ProposalEditor -> About tab -> "Team Photo URL"** (`data.images.about`)
4. **ProposalEditor -> Architecture tab -> "Diagram Image URL"** (`data.images.architecture`)

For URL-based inputs (#2-4), validation runs when the user pastes/types a URL and the preview loads. The `ImagePreview` component (`ProposalEditor.tsx:77-89`) must validate the loaded image:

- Check Content-Type header is `image/png` or `image/jpeg` (not SVG, not other)
- If the image fails to load or is an unsupported format, show error: "Image could not be loaded. Use a direct link to a PNG or JPG file."
- Add helper text below each URL input: "PNG or JPG only. Direct image URL required."

### 5B. Settings -> Branding (Enhanced)

Add to the existing branding settings page:

**Visual Identity (NEW section):**

- Logo upload (image file -> Supabase Storage `logos` bucket -> URL saved to `branding.logoUrl`)
- Logo preview (shows how it will appear on proposal cover — 80px max height, aspect ratio preserved)
- Primary color picker (hex, saved to `branding.primaryColor`) — defaults to Boots gold (#D4A843)
- Secondary color picker (hex, saved to `branding.secondaryColor`) — defaults to Boots navy (#1B2B44)
- Accent color picker (hex, saved to `branding.accentColor`)

**Existing sections remain:** Company Identity, Proposal Defaults, Contract Defaults.

### 5C. Branding Applied to Rendered Output

The `ProposalRenderer` and `ContractRenderer` must read org branding and apply:

- **Cover page:** User's logo (not Boots "B" mark), user's company name, user's colors for header/accents
- **Section headers:** Use `primaryColor` for styling
- **About section:** User's company name (not "Boots On The Ground AI")
- **Footer/watermark:** "Powered by Boots AI" — toggleable (see 5E)

**Implementation:** Replace hardcoded `BRAND` constant usage in renderers with org branding data fetched at render time. The `BRAND` constant becomes the fallback when no org branding exists.

### 5D. Branding in Public Links

`/p/[slug]` and `/c/[slug]` must fetch the proposal/contract's org branding and apply it. This means the query needs to join through to `organizations.branding` or the branding must be snapshot into the proposal record at publish time.

**Decision:** Snapshot branding into proposal/contract record at publish time. This ensures the public link always reflects the branding as it was when published, even if the user changes branding later. Add `published_branding JSONB` column to proposals and contracts tables.

**Logo URL durability:** The `logos` bucket is public. Uploads use immutable-by-convention paths: `logos/{org_id}/{timestamp}-{filename}`. When a user changes their logo, a new file is uploaded — old URLs remain valid. The snapshotted URL in `published_branding` will continue to resolve even after the org updates their logo. Bucket/file deletion is an accepted edge-case risk for pilot.

### 5E. "Powered by Boots AI" Watermark

The watermark is **not hardcoded**. Controlled by `branding.showWatermark` (boolean, default `true`).

| Plan             | Behavior                           |
| ---------------- | ---------------------------------- |
| Free / Starter   | Always shown, not toggleable       |
| Pro / Enterprise | Toggleable in Settings -> Branding |

Enforced at render time in `ProposalRenderer` and `ContractRenderer`. The `published_branding` snapshot includes `showWatermark` so public links respect the setting at time of publish.

---

## 6. Smart Conversation Engine — Technical Requirements

### 6A. Enhanced System Prompt for Chat to Proposal

The `/api/chat` builder mode system prompt must include:

1. **org_brain context** — Services, pricing, voice, and proposal patterns for this org. Fetched at conversation start, injected into system prompt.
2. **client_intelligence context** — If user mentions a client name that exists in client_intelligence, include past deal history so Boots can reference it.
3. **User's industry/role** — From org profile or onboarding data.

**New API route or enhancement:** `/api/chat` must fetch org_brain and optionally client_intelligence when `mode: 'builder'`. Currently it only fetches `chatbot_instructions`.

### 6B. org_brain Token Budget

**Hard cap: 2,000 tokens** for org_brain context in the system prompt.

**Priority order when content exceeds budget:**

1. Services + pricing (highest priority — this is what makes conversations smart)
2. Voice/tone settings
3. Proposal patterns
4. Case studies (truncated to titles + one-line descriptions only)

**Strategy:** If org_brain content exceeds 2,000 tokens after priority ordering, summarize with a fast Claude call (haiku) before injecting into the system prompt. Cache the summarized version for 1 hour to avoid re-summarizing on every chat message.

### 6C. Extraction Schema Expansion

Current builder extraction captures 6 fields. Expand to:

```typescript
interface ProposalExtraction {
  clientName: string | null;
  clientCompany: string | null;
  projectName: string | null;
  projectType: string | null;
  services: string[] | null;
  scopeDescription: string | null;
  deliverables: string[] | null;
  budgetRange: string | null;
  specificAmount: number | null;
  timeline: string | null;
  specialRequirements: string | null;
  tone: string | null;
}
```

### 6D. Tone Handling

- **Source:** Pulled silently from org_brain voice settings. Never asked during conversation.
- **Review step:** Shown as a read-only field with an edit dropdown: "Tone: Professional [v]"
- **Default:** If no org_brain tone exists, defaults to "Professional"
- **Options:** Professional, Friendly, Casual, Formal, Technical

### 6E. Notes Processing Prompt

New specialized prompt for Notes to Proposal that:

- Accepts unstructured text of any format
- Extracts all proposal-relevant fields (same schema as 6C)
- Identifies missing critical fields
- Returns both extracted data AND a list of "questions I still need answered"

---

## 7. Data Scoping — Multi-User Orgs

**All data is org-scoped.** Both `org_brain` and `client_intelligence` are keyed by `org_id` and protected by RLS via `active_org_id()`. All members of the same organization see the same:

- org_brain (services, pricing, voice, case studies)
- client_intelligence (client names, deal history, psychographics)
- Branding settings (logo, colors, watermark)

This means when two team members each open Chat to Proposal, they both get the same smart context. This is the intended behavior — org knowledge is shared, not per-user.

---

## 8. Error Handling Pattern

**Standard pattern across all flows:** Inline error banner within the current flow + retry action. Never navigate away from the user's work on error.

### Error States by Flow

| Flow                  | Error Scenario               | UI Behavior                                                                                                                                                     |
| --------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Chat to Proposal**  | API timeout mid-conversation | Inline error banner: "Connection lost. Your conversation is saved locally." + "Retry" button that resends the last message                                      |
| **Chat to Proposal**  | Generation job fails         | Inline error banner: "Proposal generation failed. [Retry] or [Edit inputs]" — returns to confirmation step                                                      |
| **Notes to Proposal** | Extraction fails             | Inline error banner below textarea: "Couldn't process your notes. Try pasting again or [Switch to Chat to Proposal]"                                            |
| **Notes to Proposal** | Generation job fails         | Same as Chat to Proposal — returns to review form                                                                                                               |
| **Agent to Proposal** | Agent pipeline crashes       | Left panel shows agent card in red with error message. Progress bar stops. "Retry Agent" button on the failed agent card. If unrecoverable: "Start Over" button |
| **Branding**          | Logo upload fails            | Inline error below upload input: "Upload failed. Check file size (max 2MB) and try again."                                                                      |
| **Branding**          | Color picker invalid         | Prevent submission — hex validation on blur                                                                                                                     |
| **All flows**         | Auth session expired         | Redirect to login with return URL preserved                                                                                                                     |

**Implementation note:** Use a shared `<InlineError message={string} onRetry={fn} />` component for consistency.

---

## 9. What Gets Built (New)

| Item                        | Type        | Description                                                                  |
| --------------------------- | ----------- | ---------------------------------------------------------------------------- |
| Proposal selector page      | Page        | New `/proposals/new` — 3 cards + "Skip to blank editor" link                 |
| Contract selector page      | Page        | New `/contracts/new` — 2 cards + "Skip to blank editor" link                 |
| "Skip to blank editor" flow | Route       | Creates empty proposal/contract record, routes to editor                     |
| Notes to Proposal flow      | Component   | Textarea + extraction + review form + clarifying questions + generate        |
| Notes to Contract flow      | Component   | Same pattern for contracts                                                   |
| Review summary form         | Component   | Editable labeled form for extracted data (Section 4C.1)                      |
| Split-screen Agent view     | Component   | Redesigned `/generate` with left/right panels (Phase E — separate feature)   |
| Live proposal preview       | Component   | Right panel that populates as agents work (Phase E)                          |
| Branding visual identity UI | Component   | Logo upload + color pickers + watermark toggle in settings                   |
| `logos` storage bucket      | Migration   | Supabase storage bucket for org logos                                        |
| `published_branding` column | Migration   | JSONB on proposals + contracts tables                                        |
| Progress dots component     | Component   | Step indicator for Chat and Notes flows                                      |
| Enhanced chat system prompt | Backend     | org_brain + client_intelligence injection with 2K token budget               |
| Notes extraction prompt     | Backend     | Specialized prompt for unstructured text processing                          |
| `InlineError` component     | Component   | Shared error banner with retry action                                        |
| Image URL validation        | Enhancement | PNG/JPG validation on ProposalEditor URL inputs (cover, team photo, diagram) |
| `scrape_website` job type   | Stub        | Job type definition only — handler built in future phase                     |
| First-time user banner      | Component   | Inline banner for empty org_brain state with Train the Brain link            |

## 10. What Gets Modified

| Item                      | Change                                                                                                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/app/proposals/page.tsx` | Remove "Generate with Boots" button, "New Proposal" -> `/proposals/new`                                                                                          |
| `PortalHeader`            | "New Proposal" button -> `/proposals/new` (not `/new`)                                                                                                           |
| `/app/dashboard/page.tsx` | Simplify to 2 cards: "Create Proposal" -> `/proposals/new`, "Create Contract" -> `/contracts/new`. Remove "Agent Orchestration" and "AI Generation Tools" cards. |
| `BootsChatBubble`         | Ensure `mode: 'support'` always, update system prompt                                                                                                            |
| `BootsChatPanel`          | Add org_brain context fetching for builder mode                                                                                                                  |
| `/api/chat/route.ts`      | Fetch org_brain + client_intelligence for builder mode, with token budget                                                                                        |
| `boots-system-prompt.ts`  | Enhanced builder prompt with org context                                                                                                                         |
| `ProposalRenderer`        | Replace `BRAND` constant with org branding, add watermark toggle                                                                                                 |
| `ContractRenderer`        | Replace `BRAND` constant with org branding, add watermark toggle                                                                                                 |
| `/p/[slug]`               | Fetch published_branding, pass to renderer                                                                                                                       |
| `/c/[slug]`               | Fetch published_branding, pass to renderer                                                                                                                       |
| Settings branding page    | Add logo upload + color pickers + watermark toggle                                                                                                               |
| `/api/org/route.ts`       | Handle logo URL storage + watermark setting                                                                                                                      |
| `ProposalEditor.tsx`      | Add image URL validation (PNG/JPG only) on cover, team photo, and diagram URL inputs. Add helper text below each: "PNG or JPG only. Direct image URL required."  |
| `ImagePreview` component  | Validate loaded image format, show error for unsupported types                                                                                                   |

## 11. What Gets Removed

| Item                                    | Why                                                |
| --------------------------------------- | -------------------------------------------------- |
| `ProposalCreationWizard` component      | Replaced by Chat to Proposal + Notes to Proposal   |
| `/app/new/page.tsx` route               | Replaced by `/proposals/new`                       |
| "Generate with Boots" button            | Agent to Proposal is now an option in the selector |
| Dashboard "Agent Orchestration" card    | Now an option within New Proposal                  |
| Dashboard "AI Generation Tools" card    | Redundant                                          |
| `compileWizardNotes()` in wizard-config | Wizard is removed                                  |
| ContractEditor hero state (4 options)   | Replaced by contract selector page                 |

**Note:** "Start Blank" is NOT removed — it moves from a card to a small text link below the cards. See Section 4A.

---

## 12. Database Changes

### Migration 025: Generation UX support

```sql
-- Logo storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('logos', 'logos', true);

-- Storage policy: org members can upload their org's logo
CREATE POLICY "Org members can manage logos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'logos' AND (storage.foldername(name))[1] = (SELECT active_org_id()::text))
  WITH CHECK (bucket_id = 'logos' AND (storage.foldername(name))[1] = (SELECT active_org_id()::text));

-- Published branding snapshot for white-labeled public links
ALTER TABLE proposals ADD COLUMN published_branding JSONB DEFAULT NULL;
ALTER TABLE contracts ADD COLUMN published_branding JSONB DEFAULT NULL;
```

---

## 13. Implementation Phases

### Phase A: Foundation (Selector Pages + Cleanup)

1. Create `/proposals/new` selector page with 3 cards + "Skip to blank editor" link
2. Create `/contracts/new` selector page with 2 cards + "Skip to blank editor" link
3. Update all nav/buttons to point to new routes
4. Remove duplicate entry points
5. Remove ProposalCreationWizard
6. Update dashboard to 2 cards
7. Lock support widget to support-only mode
8. Add first-time user banner for empty org_brain state

### Phase B: Smart Chat to Proposal

1. Enhance `/api/chat` to fetch org_brain for builder mode (with 2K token budget + summarization)
2. Enhance builder system prompt with org context + client intelligence
3. Expand extraction schema to full ProposalExtraction interface
4. Wire Chat to Proposal card -> enhanced BootsChatPanel (builder mode, inline on page)
5. Add progress dots
6. Connect extracted data -> `/api/generate-proposal` (existing Node.js worker)
7. Add conversation draft persistence (localStorage, 24hr expiry)
8. Add `scrape_website` job type stub (type definition + DB constraint only, no handler)

### Phase C: Notes to Proposal / Contract

1. Build notes input component (textarea + action bar)
2. Create notes extraction prompt (API-side Claude call)
3. Build review form component (editable labeled fields — Section 4C.1)
4. Handle missing-field conversational follow-up (2-3 targeted questions)
5. Wire to `/api/generate-proposal` / `/api/generate-contract` (existing Node.js worker)

### Phase D: Branding System

1. Migration 025 (logos bucket + published_branding columns)
2. Logo upload UI in branding settings (with image validation per Section 5A)
3. Color picker UI in branding settings
4. Watermark toggle UI (plan-gated: Pro/Enterprise only)
5. Update ProposalRenderer to use org branding (with BRAND fallback + watermark toggle)
6. Update ContractRenderer to use org branding
7. Snapshot branding at publish time (including showWatermark and logoUrl)
8. Update `/p/[slug]` and `/c/[slug]` to use published_branding
9. Add image URL validation to ProposalEditor (cover, team photo, diagram inputs)
10. Update ImagePreview component with format validation

### Phase E: Agent to Proposal (Split-Screen) — SEPARATE FEATURE

**Prerequisite:** boots-brain frontend wiring (Tasks 8-11) must be complete.

1. Redesign `/generate` page with split-screen layout
2. Build left panel: agent activity feed (reuse AgentConversationFeed)
3. Build right panel: live proposal preview skeleton
4. Wire Supabase Realtime to populate preview sections as agents complete
5. Completion state -> "Open in Editor"
6. Wire as third card option from `/proposals/new`

### Phase F: Integration + Polish

1. Wire org_brain into standard worker generation path (not just brain pipeline)
2. Ensure Chat to Contract uses enhanced extraction
3. Progress indicator polish
4. Mobile-aware (not full responsive, but not broken)
5. Error states for all flows (using shared InlineError component — see Section 8)

---

## 14. Testing Requirements

### Unit Tests

- Notes extraction prompt: given messy input, extracts correct fields
- Enhanced chat system prompt: includes org_brain context
- org_brain token budget: content exceeding 2K tokens is summarized
- Branding snapshot: published_branding populated at publish time
- Branding fallback: BRAND constant used when no org branding exists
- Watermark toggle: respected in rendered output based on plan
- Support widget: mode is always 'support', never 'builder'
- Selector routing: each card routes to correct flow
- "Skip to blank editor": creates empty record and routes to editor
- Image URL validation: rejects SVG, accepts PNG/JPG, rejects files >2MB
- Review form: empty fields show placeholder, arrays support add/remove
- Tone handling: pulled from org_brain, defaults to Professional when absent

### Integration Tests

- Chat to Proposal: full conversation -> extraction -> generation via worker -> proposal created
- Notes to Proposal: paste notes -> extraction -> review form -> edit field -> generation -> proposal created
- Notes missing fields: extraction with gaps -> Boots asks 2-3 questions -> user answers -> generation
- Branding: set logo + colors -> generate proposal -> rendered output uses custom branding
- Public link: published proposal shows published_branding, not current org branding
- Agent to Proposal: launch -> agents run -> preview populates -> completion (Phase E)
- Multi-user: two users in same org see same org_brain/client_intelligence data

### Smoke Tests (Production)

1. Login -> Proposals -> New Proposal -> see 3 cards + "Skip to blank editor" link
2. Chat to Proposal -> Boots references my services from org_brain -> generates proposal with my branding
3. Notes to Proposal -> paste meeting notes -> review editable form -> edit a field -> generate -> proposal has correct details
4. Agent to Proposal -> split-screen shows agent activity + live preview -> completes (Phase E)
5. Settings -> Branding -> upload logo + set colors -> generate new proposal -> cover shows my logo + colors
6. Publish proposal -> open public link -> shows my branding, not Boots branding
7. Contracts -> New Contract -> see 2 cards -> Chat to Contract works
8. Support widget -> ask to generate -> it redirects, doesn't generate
9. Dashboard -> 2 cards only, both route correctly
10. No duplicate "New Proposal" buttons anywhere in the app
11. "Skip to blank editor" -> opens editor with empty proposal
12. ProposalEditor -> paste SVG URL in Hero Image -> see validation error
13. ProposalEditor -> paste valid JPG URL in Team Photo -> preview loads
14. New user (empty org_brain) -> see inline banner with Train the Brain link
15. Change branding after publishing -> public link still shows old branding

## Smoke Test Results in Production (03-01-26)

Item|Comments | 1 | Logged in | Confirmed seeing 3 new cards + skip blank editor | Pass |
| 2 | Chat to Proposal | Confirmed Boots references my name and message | When navigating to settings by clicking the link to Train the Brain it brings you to 'Add knowledge' first and a drop down to select category. The services selection is a drop down but doesn't allow you to select a new service. Inside the Add Knowledge card it shows an example 'We offer custom AI automation for small businesses, specializing in scheduling and lead capture' - this font is too light and needs to be darker for easier read and add a quick win for copy/paste for example. | **needs to be fixed** |

<CRITICAL the Chat to Proposal does not work it says coming soon for both paths a) Get Started and b) inside the chatbox window. This experience is under construction.>
<CRITICAL The +New Proposal Button still exists in the UI and it's does nothing when clicking it>

| 3 |Notes to Proposal| Train the Brain | 4B |
| 4 | Settings | Train the Brain | 4B |
| 5 | Publish Proposal| Train the Brain | 4B |
| 6 | Contracts | Train the Brain | 4B |
| 7 | Support Widget | Train the Brain | 4B |
| 8 | Dashboard | Train the Brain | 4B |
| 9 | Proposal Duplicate | Train the Brain | 4B |
| 10 | No duplicate New Proposal | Train the Brain | 4B |
| 11 | Skip to blank editor | Train the Brain | 4B |
| 12 | Proposal Editor | Train the Brain | 4B |
| 13 | Teach Boots About Your Business for Smarter Proposals | Train the Brain | 4B |
| 14 | Teach Boots About Your Business for Smarter Proposals | Train the Brain | 4B |
| 15 | Teach Boots About Your Business for Smarter Proposals | Train the Brain | 4B |

---

Open questions:

1.  In org_brain why is embedding vector column all = NULL? Is this included in scope? Later phase?
2.  In org_brain why is metadata jsonb column all = NULL? Is this included in scope? Later phase?
3.  What does latest migration in the remote DB is enhance_audit_log. I see there's some drift between local migration mean?

## 15. Risks and Mitigations

| Risk                                   | Impact                 | Mitigation                                                                                                                                                   |
| -------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Smart conversation is too chatty       | Users abandon          | Cap at 5-6 exchanges max. If Boots has org_brain data, skip questions it can answer itself.                                                                  |
| Notes extraction misses key fields     | Bad proposals          | Always show review form + conversational follow-up for missing critical fields. Never auto-generate without user confirmation.                               |
| Split-screen is complex to build       | Delays launch          | Phase E is a separate feature. Ship A-D first. Agent to Proposal can launch after Chat + Notes are live.                                                     |
| Branding snapshot adds data redundancy | Storage cost           | JSONB is small (~1KB per record). Worth it for stable public links.                                                                                          |
| Removing wizard breaks existing users  | Lost work              | Wizard data was never saved — each session starts fresh. No data migration needed.                                                                           |
| org_brain empty for new users          | Dumb conversations     | Inline banner pushes to Train the Brain. Boots falls back to asking more questions conversationally. Post-signup website scrape pre-populates data (future). |
| org_brain context blows token budget   | API costs / errors     | Hard cap at 2K tokens. Priority-ordered fields. Summarization via haiku for overflow.                                                                        |
| Image URL validation too strict        | Users can't add images | Only enforce format (PNG/JPG), not dimensions. Show clear error messages with accepted formats.                                                              |

---

## 16. Success Metrics

- **Time to first proposal:** < 3 minutes from login for returning user
- **Flow completion rate:** Track drop-off at each step (should be < 30% per step)
- **Notes to Proposal usage:** At least 20% of proposals generated via notes path within 30 days
- **Branding adoption:** > 50% of pilot users set custom logo within first week
- **Support widget misuse:** < 5% of support conversations attempt generation

---

## 17. Resolved Questions (from Damara's Review)

All 15 items from Damara's review have been incorporated into the PRD:

| #   | Item                              | Resolution                                                                                                                                      | Section |
| --- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1   | Chat to Proposal backend          | Existing Node.js worker (`generate_proposal` job), NOT brain pipeline                                                                           | 4B      |
| 2   | Start Blank spec                  | "Skip to blank editor" text link below cards, routes to editor                                                                                  | 4A, 9   |
| 3   | Error states                      | Standard pattern: InlineError component + retry. Per-flow table added                                                                           | 8       |
| 4   | Autosave/draft                    | localStorage keyed by session ID, 24hr expiry, resume prompt                                                                                    | 4B      |
| 5   | Notes review step                 | Editable labeled form with field behaviors specified                                                                                            | 4C.1    |
| 6   | New client in Agent to Proposal   | Auto-created via client_intelligence on proposal completion                                                                                     | 4D      |
| 7   | Progress dots on Agent flow       | Not shown — split-screen has its own progress bar                                                                                               | 4A, 4D  |
| 8   | First-time user empty org_brain   | Inline banner: "I don't know your services yet" + Train the Brain link                                                                          | 4A      |
| 9   | Logo/image upload constraints     | PNG/JPG only, 2MB max, 80px display height, SVG excluded. Applies to branding upload AND ProposalEditor URL inputs (cover, team photo, diagram) | 5A      |
| 10  | published_branding snapshot scope | URL-only, immutable upload paths, accepted edge-case risk for pilot                                                                             | 5D      |
| 11  | Tone field handling               | Pulled silently from org_brain, shown read-only in review, defaults to Professional                                                             | 6D      |
| 12  | org_brain token budget            | 2K token hard cap, priority-ordered fields, haiku summarization for overflow                                                                    | 6B      |
| 13  | Post-signup website scrape        | Stub spec: `scrape_website` job type definition, handler in future phase                                                                        | 4A      |
| 14  | Watermark toggleable              | `showWatermark` boolean in branding, plan-gated (Free/Starter = always on)                                                                      | 5E      |
| 15  | Multi-user org data sharing       | All org-scoped via org_id + RLS. Explicitly stated.                                                                                             | 7       |

Next steps: Smoke Test

Smoke test checklist for the onboarding gate:

1. Open incognito → go to boots-proposals.vercel.app → sign up as new user
2. After email confirm + login → should redirect to /onboarding (not /proposals)
3. Try navigating to /proposals directly → should redirect back to /onboarding
4. Complete the chat (company name, industry, location, services, tone, differentiator, pricing)
5. Confirm summary → should redirect to /dashboard
6. Create a proposal → verify it uses YOUR branding, not "Boots On The Ground AI"
