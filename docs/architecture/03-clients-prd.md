# PRD 03 — Clients Page Redesign
**Product:** Boots Proposals · **Assigned to:** Ralphy 🤖
**Estimated Size:** Large (2–3 days)
**Priority:** High
**Branch:** `feature/clients-redesign`

---

## What & Why

Replace the alphabetical client list at `/clients` with a master/detail layout that gives the seller full relationship context in under 8 seconds. The left panel is a searchable client list. The right panel shows: a KPI strip (LTV, open proposals, relationship score, last touch), a relationship lifecycle stepper, every proposal ever sent, full activity timeline, Boots Brain knowledge card, contacts list, and tags. This is the single source of truth for every client relationship.

---

## Success Criteria

- [ ] Master/detail layout: left list (280px) + right detail panel (fills remaining width)
- [ ] Client list is searchable and filterable (All / Active / Signed / Cold)
- [ ] Selected client highlighted in list with gold left border
- [ ] Detail panel KPI strip: Lifetime Value, Open Proposals, Relationship Score, Last Touch
- [ ] Relationship lifecycle stepper with 5 stages, current stage highlighted
- [ ] Proposals & Quotes table shows all docs for client with stage + value + Open link
- [ ] Activity timeline shows all events in reverse-chronological order
- [ ] Boots Brain knowledge card shows: Tone, What Matters, Watch-Outs, Win Pattern
- [ ] "Refresh" on Brain card triggers re-generation via API
- [ ] Contacts list with primary flag, "+ Add" button
- [ ] Tags display below contacts
- [ ] "New proposal" button in detail header navigates to `/proposals/new?clientId=[id]`
- [ ] Responsive: on mobile, list and detail are separate screens (tap to navigate)

---

## User Flow

1. Seller navigates to `/clients`
2. Left panel shows client list sorted by `lastTouchAt` descending
3. First client is auto-selected — detail panel loads
4. Seller types in search → list filters by client name or contact email
5. Seller clicks a filter chip ("Active") → list shows only active clients
6. Seller clicks a different client → detail panel updates (no page navigation)
7. Seller reads Brain card, clicks "Refresh" → card regenerates (loading spinner)
8. Seller clicks "+ Add" under Contacts → inline form appears for new contact
9. Seller clicks "New proposal" → navigates to `/proposals/new?clientId=[id]`
10. Seller clicks "Open →" on a proposal row → navigates to `/proposals/[id]`

---

## Technical Requirements

### Frontend

**Page file:** `src/app/(seller)/clients/page.tsx`

**Components to create:**
- `src/components/clients/ClientListPanel.tsx` — fixed-width left panel with search, filters, list
- `src/components/clients/ClientListItem.tsx` — single row: avatar, name, industry, status badge, LTV, last touch
- `src/components/clients/ClientDetailPanel.tsx` — scrollable right panel, orchestrates all sub-components
- `src/components/clients/ClientKpiStrip.tsx` — 4 KPI cards in a row
- `src/components/clients/RelationshipStepper.tsx` — 5-stage horizontal stepper
- `src/components/clients/ProposalsTable.tsx` — table of all proposals for this client
- `src/components/clients/ActivityTimeline.tsx` — vertical timeline of events
- `src/components/clients/BrainKnowledgeCard.tsx` — Brain card with 4 sections + Refresh
- `src/components/clients/ContactsList.tsx` — contacts list with primary badge + add form
- `src/components/clients/ClientTagsList.tsx` — tag chips

**Client status badge logic:**
```typescript
function getClientStatusBadge(client: Client): { label: string; style: BadgeStyle } {
  if (client.stage === 'won' && client.hasActiveProposal) return { label: 'Active', ... }
  if (client.lastSignedAt && daysSince(client.lastSignedAt) < 90) return { label: 'Signed', ... }
  if (daysSince(client.lastTouchAt) > 60) return { label: 'Cold', ... }
  if (client.hasOpenProposal) return { label: 'Engaging', ... }
  return { label: 'Awaiting view', ... }
}
```

**Relationship lifecycle stages:**
```typescript
const LIFECYCLE_STAGES = ['Lead', 'Qualified', 'Proposed', 'Won', 'Repeat']
// Current stage highlighted in gold (#F7B844 background, #182848 text)
// Completed stages: checkmark + muted
// Future stages: muted dot
```

**Activity timeline event icons:**
```typescript
const EVENT_ICON_MAP: Record<ClientEventType, string> = {
  proposal_sent:    'send',
  proposal_viewed:  'eye',
  proposal_signed:  'pen-tool',
  payment_captured: 'credit-card',
  comment_added:    'message-circle',
  brain_research:   'sparkles',
  message_sent:     'mail',
}
// Events from seller: gold dot
// Events from buyer: navy dot
// Events from Brain: teal dot
```

**Styling:**
```
Layout: display grid, gridTemplateColumns: 280px 1fr, height: 100vh overflow hidden
Left panel: background #ffffff, border-right 1px solid #e5e7eb, overflow-y auto
Right panel: background #f4f5f7, overflow-y auto, padding 0

Client list item height: ~72px
Selected item: border-left 3px solid #F7B844, background #fffdf7

KPI strip: 4 columns, gap 14px, padding 24px 28px
KPI card: background #ffffff, border-radius 10px, border 1px solid #e5e7eb, padding 16px 20px
KPI value: font-size 24px, font-weight 800, color #182848
KPI label: font-size 10px, uppercase, letter-spacing 0.08em, color #9ca3af

Relationship score color:
  80–100: color #10b981 (green) — "Strong"
  50–79:  color #F7B844 (gold) — "Growing"
  <50:    color #ef4444 (red) — "At risk"

Stepper current stage: background #F7B844, color #182848, font-weight 700, border-radius 8px, padding 10px 16px
Stepper completed: checkmark, color #10b981
Stepper future: muted dot, color #9ca3af

Brain card: right sidebar, background #ffffff, border-left 1px solid #e5e7eb
Brain card section label: font-size 11px, font-weight 700, color #F7B844, uppercase, letter-spacing 0.08em
Brain card body: font-size 13px, line-height 1.6, color #182848

Activity timeline dot: 10px circle, colored by event source
Timeline connector: 1px solid #e5e7eb vertical line

Proposals table:
  Header: font-size 10px, uppercase, letter-spacing 0.06em, color #9ca3af
  Row: padding 14px 0, border-bottom 1px solid #f3f4f6
  Stage badge: same pill styles as Pipeline
```

---

### Backend

**New API routes:**

#### `GET /api/clients`
```typescript
// Query params
type ClientsQuery = {
  filter?: 'all' | 'active' | 'signed' | 'cold'
  search?: string   // matches name or contact email
}

// Response
type ClientsResponse = {
  success: true
  data: ClientListItem[]
}

type ClientListItem = {
  id: string
  name: string
  industry: string
  type: 'commercial' | 'residential' | 'government'
  statusBadge: ClientStatusBadge
  ltv: number
  lastTouchAt: string
  openProposalCount: number
}
```

#### `GET /api/clients/[id]`
```typescript
// Response
type ClientDetailResponse = {
  success: true
  data: ClientDetail
}

type ClientDetail = {
  id: string
  name: string
  industry: string
  type: string
  avatarInitial: string
  primaryContact: Contact
  isLive: boolean          // buyer viewing something right now
  stage: RelationshipStage
  stageSince: string

  // KPI strip
  ltv: number
  openProposalCount: number
  openProposalStage: string
  relationshipScore: number  // 0–100
  relationshipScoreLabel: 'Strong' | 'Growing' | 'At risk'
  lastTouchAt: string
  lastTouchSummary: string   // "Email + portal view"

  // Stepper
  lifecycle: {
    stage: RelationshipStage
    enteredAt: string
  }[]

  // Proposals table
  proposals: ClientProposalRow[]

  // Activity timeline
  events: ClientEvent[]

  // Brain
  brain: ClientBrain | null

  // Contacts
  contacts: Contact[]

  // Tags
  tags: string[]
}

type RelationshipStage = 'lead' | 'qualified' | 'proposed' | 'won' | 'repeat'

type ClientProposalRow = {
  id: string
  title: string
  stage: string
  value: number
  updatedAt: string
}

type ClientEvent = {
  id: string
  type: ClientEventType
  actorName: string
  actorType: 'seller' | 'buyer' | 'brain'
  description: string
  body?: string       // for comments
  createdAt: string
}

type ClientEventType =
  | 'proposal_sent'
  | 'proposal_viewed'
  | 'proposal_signed'
  | 'payment_captured'
  | 'comment_added'
  | 'brain_research'
  | 'message_sent'

type ClientBrain = {
  tone: string
  whatMatters: string
  watchOuts: string
  winPattern: string
  updatedAt: string
  generationStatus: 'ready' | 'generating' | 'error'
}

type Contact = {
  id: string
  name: string
  role: string
  email: string
  isPrimary: boolean
}
```

#### `POST /api/clients/[id]/brain/refresh`
```typescript
// Triggers async Brain re-generation for this client
// Returns immediately with { success: true, status: 'generating' }
// Client polls GET /api/clients/[id] to see when generationStatus changes to 'ready'
```

#### `POST /api/clients/[id]/contacts`
```typescript
type CreateContactBody = {
  name: string      // required, max 100 chars
  role: string      // max 80 chars
  email: string     // valid email
  isPrimary: boolean
}

// If isPrimary = true, demote existing primary to false
// Response: { success: true, data: Contact }
```

#### `DELETE /api/clients/[id]/contacts/[contactId]`
```typescript
// Cannot delete if only 1 contact remains — return 400
// Response: { success: true }
```

---

### Data Model

```typescript
// src/types/clients.ts — see full types above

// New Supabase table: client_brain
// (clients table assumed to already exist)
```

```sql
-- Migration: add_client_brain_table.sql
create table client_brain (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  org_id uuid not null references orgs(id),
  tone text not null default '',
  what_matters text not null default '',
  watch_outs text not null default '',
  win_pattern text not null default '',
  generation_status text not null default 'ready'
    check (generation_status in ('ready', 'generating', 'error')),
  updated_at timestamptz not null default now()
);

create unique index on client_brain(client_id);
create index on client_brain(org_id);

alter table client_brain enable row level security;

create policy "org members can read client_brain"
  on client_brain for select
  using (org_id = active_org_id());

create policy "org members can update client_brain"
  on client_brain for update
  using (org_id = active_org_id());
```

Required columns on existing `clients` table (add via migration if missing):
- `relationship_stage` text — `'lead' | 'qualified' | 'proposed' | 'won' | 'repeat'`
- `relationship_score` integer — 0–100
- `last_touch_at` timestamptz
- `tags` text[]

---

### State Management

```typescript
// Clients page state
const [selectedClientId, setSelectedClientId] = useState<string | null>(null)
const [filter, setFilter] = useState<'all' | 'active' | 'signed' | 'cold'>('all')
const [search, setSearch] = useState<string>('')
const [clients, setClients] = useState<ClientListItem[]>([])
const [clientDetail, setClientDetail] = useState<ClientDetail | null>(null)
const [detailLoading, setDetailLoading] = useState(false)
const [listLoading, setListLoading] = useState(true)
const [error, setError] = useState<string | null>(null)
```

On client selection: `setSelectedClientId(id)` → fetch `GET /api/clients/[id]` → `setClientDetail`.
Auto-select first client in list after initial load.

---

## Edge Cases & Error Handling

| Scenario | Behavior |
|---|---|
| Client has no proposals | Proposals table shows: "No proposals sent yet. [New proposal button]" |
| Client has no Brain card | Brain section shows: "Not yet generated. [Generate button]" |
| Brain refresh in progress | Show spinner in Brain card header, disable Refresh button, poll every 3s |
| Brain generation fails | Show: "Generation failed. Try again." with retry button |
| Client has 1 contact | Delete contact button disabled with tooltip: "At least one contact required" |
| Setting new primary contact | Previous primary auto-demoted — no confirmation needed |
| Search no results | Show: "No clients match '[query]'" |
| Client `isLive` | Show "Viewing now" blue dot next to client name in header |
| `relationshipScore` null | Show "—" instead of score |
| Empty activity timeline | Show: "No activity recorded yet." |
| Mobile: no client selected | Show list full-width; tapping a client pushes detail into view |

---

## Files to Modify / Create

**Create:**
- `src/app/(seller)/clients/page.tsx`
- `src/components/clients/ClientListPanel.tsx`
- `src/components/clients/ClientListItem.tsx`
- `src/components/clients/ClientDetailPanel.tsx`
- `src/components/clients/ClientKpiStrip.tsx`
- `src/components/clients/RelationshipStepper.tsx`
- `src/components/clients/ProposalsTable.tsx`
- `src/components/clients/ActivityTimeline.tsx`
- `src/components/clients/BrainKnowledgeCard.tsx`
- `src/components/clients/ContactsList.tsx`
- `src/components/clients/ClientTagsList.tsx`
- `src/app/api/clients/route.ts` (GET)
- `src/app/api/clients/[id]/route.ts` (GET)
- `src/app/api/clients/[id]/brain/refresh/route.ts` (POST)
- `src/app/api/clients/[id]/contacts/route.ts` (POST)
- `src/app/api/clients/[id]/contacts/[contactId]/route.ts` (DELETE)
- `src/types/clients.ts`
- `supabase/migrations/[timestamp]_add_client_brain_table.sql`

**Modify:**
- `src/components/nav/SellerNav.tsx` — Clients nav item
- `src/app/(seller)/layout.tsx` — ensure route exists

---

## Design Specs

```
Left panel width: 280px (fixed)
Right panel: flex-1

Client avatar (no photo): 32px circle, background #182848, text gold #F7B844, font-size 13px, font-weight 800
Client avatar (with emoji/initial): same shape

Detail panel header: background #ffffff, padding 20px 28px, border-bottom 1px solid #e5e7eb
Header actions: Message (ghost btn), Schedule (ghost btn), New proposal (primary btn)

Proposals table columns: Title, Stage, Value, Updated, [Open →]
  Title: 14px, font-weight 600
  Stage: pill badge (same styles as pipeline)
  Value: 14px, font-weight 700

Timeline event label: 12px
Timeline actor name: font-weight 700
Timeline timestamp: 10px, color #9ca3af
Timeline body (for comments): background #f4f5f7, border-left 2px solid #F7B844, padding 8px 10px, border-radius 0 6px 6px 0, font-style italic

Responsive (< 768px):
  Layout: single column
  No client selected: show full-width client list
  Client selected: show full-width detail panel with "← Back" button in header
```

---

## Dependencies

No new packages. Use existing:
- `zod` — API validation
- Supabase server client
- Existing `ProposalStage` type from Pipeline PRD

---

## Security Checklist

- [ ] All client routes scoped to `active_org_id()` via RLS
- [ ] `GET /api/clients/[id]` — validate client belongs to seller's org before returning
- [ ] Brain card content: never expose raw Anthropic API calls in client — server-side only
- [ ] Contact email: validate with Zod regex server-side
- [ ] `search` param: sanitize — no SQL injection risk with parameterized Supabase queries
- [ ] Brain polling: max 20 polls per refresh attempt — bail after 60 seconds

---

## Testing Checklist

- [ ] Left panel loads client list on mount
- [ ] First client auto-selected, detail panel shows
- [ ] Clicking different client updates detail without page reload
- [ ] Search filters list by name and contact email
- [ ] Filter chips (All/Active/Signed/Cold) show correct subsets
- [ ] KPI strip shows correct LTV, score, last touch
- [ ] Relationship stepper highlights current stage
- [ ] Proposals table shows all proposals with correct stages
- [ ] Activity timeline renders events in reverse-chronological order
- [ ] Brain card shows all 4 sections
- [ ] "Refresh" triggers regeneration, shows spinner, updates card
- [ ] Contacts list shows primary flag
- [ ] "+ Add" opens inline contact form, saves new contact
- [ ] Cannot delete last contact (button disabled)
- [ ] "New proposal" navigates to `/proposals/new?clientId=[id]`
- [ ] "Open →" on proposal row navigates to `/proposals/[id]`
- [ ] Mobile: list full-screen → tap → detail full-screen → back works
- [ ] Empty states render for proposals, activity, brain

---

## Out of Scope

- CRM sync (Salesforce, HubSpot)
- Client-side login / buyer portal accounts
- Bulk client import
- Client merge / deduplication
- Custom relationship score formula editing
