# PRD 01 — Library Redesign
**Product:** Boots Proposals · **Assigned to:** Ralphy 🤖
**Estimated Size:** Large (2–3 days)
**Priority:** High
**Branch:** `feature/library-redesign`

---

## What & Why

Replace the flat template list at `/library` with a curated, win-rate-ranked, AI-surfaced building block library. Sellers currently re-use the last thing they touched instead of what actually wins deals. This redesign introduces four content type tabs, win-rate badges, category filters, Brain insight banners, and full CRUD — so every proposal starts from the best available material.

---

## Success Criteria

- [ ] Four tabs render: Proposal templates, Section blocks, Pricing modules, Voice & tone
- [ ] Each card shows win-rate badge (hidden if `sentCount < 5`)
- [ ] Category filter chips (All / Industry / Service / Case study) filter the grid
- [ ] Search filters across `title + description + tags`
- [ ] Sort by win rate (default), most-used, recently-added works
- [ ] Brain insight banner renders with dynamic copy
- [ ] Preview modal opens on eye icon click
- [ ] "Use" button drops item into current draft or creates new draft
- [ ] Create from signed proposal: `POST /api/library/items` from proposal ID
- [ ] Import from file: accepts `.md`, `.docx`, creates draft item
- [ ] Edit metadata modal (title, description, tags, category)
- [ ] Delete with confirmation dialog
- [ ] All states (loading, empty, error) render correctly
- [ ] Responsive: collapses to 1-column on mobile

---

## User Flow

1. Seller navigates to `/library`
2. Page loads with Proposal templates tab active, sorted by win rate descending
3. Brain banner surfaces the highest-opportunity insight ("Your Brand Voice Audit wins 88% — 3 drafts could use it")
4. Seller filters by "Service" chip → grid narrows
5. Seller hovers a card → Preview button appears
6. Seller clicks eye icon → preview modal opens with full template body
7. Seller clicks "Use" → if on a proposal, block is inserted; if not, new proposal draft opens with item pre-loaded
8. Seller clicks "+ New template" → blank editor opens
9. Seller clicks Import → file picker opens → `.md` or `.docx` uploads → new item created in draft state

---

## Technical Requirements

### Frontend

**Page file:** `src/app/(seller)/library/page.tsx`

**Components to create:**
- `src/components/library/LibraryHeader.tsx` — title, eyebrow, Import + New template buttons
- `src/components/library/LibraryTabs.tsx` — four tabs with count badges
- `src/components/library/BrainInsightBanner.tsx` — navy banner, B avatar, insight copy, CTA button
- `src/components/library/LibraryFilters.tsx` — segmented category chips + search input + sort dropdown
- `src/components/library/LibraryGrid.tsx` — 3-col responsive grid, accepts `items: LibraryItem[]`
- `src/components/library/LibraryCard.tsx` — full card with category pill, win-rate badge, mini preview placeholder, use count, eye + Use buttons
- `src/components/library/PreviewModal.tsx` — full-screen modal overlay, renders template body, Use button in footer
- `src/components/library/EditMetadataModal.tsx` — title, description, tags (multi-input), category select, save
- `src/components/library/ImportModal.tsx` — drag-drop or file picker, accepts `.md` `.docx`, shows upload progress

**Interactions:**
- Tab switch → re-fetch or filter client-side (data already loaded)
- Category chip → instant client filter (no re-fetch)
- Search → debounced 300ms, client filter on `title + description + tags`
- Sort → client-side sort on current data
- "Use" button → call `POST /api/proposals/[id]/blocks` if `proposalId` in context, else `POST /api/proposals` with `templateId`
- Import → `POST /api/library/import` with multipart form

**Styling:**
```
Background: var(--bg-app) = #f4f5f7
Card background: #ffffff
Card border: 1px solid #e5e7eb
Card border-radius: 12px
Card padding: 18px
Card hover: box-shadow 0 4px 16px rgba(0,0,0,0.08), transform translateY(-1px)

Category pills:
  Industry: background rgba(247,184,68,0.15), color #b58a14
  Service: background rgba(44,132,168,0.15), color #1a5e7a
  Case study: background rgba(124,58,237,0.12), color #6d28d9

Win rate badge colors:
  >= 80%: color #0e7e76 (teal)
  60–79%: color #b58a14 (gold-dark)
  < 60%: color #c0392b (red)

Brain banner: background linear-gradient(135deg, #182848 0%, #1a2942 100%)
Brain avatar: background #F7B844, color #182848, 28x28px circle, font-weight 800

Tab active: border-bottom 2px solid #F7B844, color #182848, font-weight 700
Tab inactive: color #6b7280, font-weight 500

Grid: 3 columns desktop, 2 columns tablet (768px), 1 column mobile (480px)
```

---

### Backend

**New API routes:**

#### `GET /api/library/items`
```typescript
// Query params
type LibraryItemsQuery = {
  type?: 'template' | 'section' | 'pricing' | 'voice'
  category?: 'Industry' | 'Service' | 'Case study' | 'All'
  sort?: 'winRate' | 'useCount' | 'createdAt'
  search?: string // searches title + description + tags
}

// Response
type LibraryItemsResponse = {
  success: true
  data: LibraryItem[]
}
```

#### `POST /api/library/items`
```typescript
// Request body
type CreateLibraryItemBody = {
  type: 'template' | 'section' | 'pricing' | 'voice'
  category: 'Industry' | 'Service' | 'Case study'
  title: string           // max 120 chars
  description: string     // max 300 chars
  body: string            // markdown content
  tags: string[]          // max 10 tags, each max 30 chars
  sourceProposalId?: string // if created from signed proposal
}

// Response
{ success: true, data: LibraryItem }
```

#### `PATCH /api/library/items/[id]`
```typescript
// Partial update — title, description, tags, category, body only
type UpdateLibraryItemBody = Partial<Pick<LibraryItem, 'title' | 'description' | 'tags' | 'category' | 'body'>>

// Response
{ success: true, data: LibraryItem }
```

#### `DELETE /api/library/items/[id]`
```typescript
// Soft delete — sets deletedAt timestamp
// Response
{ success: true }
```

#### `POST /api/library/import`
```typescript
// Multipart form: file (.md or .docx)
// Parses file content → creates draft LibraryItem
// For .docx: use existing docx parsing pattern
// Response
{ success: true, data: LibraryItem }
```

#### `GET /api/library/brain-insight`
```typescript
// Returns Brain's top insight for this seller
// Response
type BrainInsightResponse = {
  success: true
  data: {
    headline: string       // "Your Brand Voice Audit wins 88% — your highest"
    cta: string            // "Suggest swaps"
    ctaAction: 'suggest_swaps' | 'use_template' | 'dismiss'
    relatedItemId?: string
    relatedDraftCount?: number
  }
}
```

---

### Data Model

```typescript
// src/types/library.ts

type LibraryItemType = 'template' | 'section' | 'pricing' | 'voice'
type LibraryItemCategory = 'Industry' | 'Service' | 'Case study'

interface LibraryItem {
  id: string
  type: LibraryItemType
  category: LibraryItemCategory
  title: string
  description: string
  body: string            // markdown
  tags: string[]
  createdBy: string       // user id
  createdAt: string       // ISO timestamp
  updatedAt: string
  deletedAt: string | null
  useCount: number        // incremented on each "Use" action
  sentCount: number       // proposals using this item that were sent
  signedCount: number     // proposals using this item that were signed
  winRate: number | null  // signedCount / sentCount · null if sentCount < 5
}
```

**Supabase table:** `library_items`
```sql
-- Migration: add_library_items_table.sql
create table library_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id),
  type text not null check (type in ('template','section','pricing','voice')),
  category text not null check (category in ('Industry','Service','Case study')),
  title text not null,
  description text not null default '',
  body text not null default '',
  tags text[] not null default '{}',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  use_count integer not null default 0,
  sent_count integer not null default 0,
  signed_count integer not null default 0
);

-- Win rate is computed on read: signed_count::float / nullif(sent_count, 0)
-- Only show if sent_count >= 5

create index on library_items(org_id, type, deleted_at);
create index on library_items(org_id, category);

-- RLS
alter table library_items enable row level security;

create policy "org members can read"
  on library_items for select
  using (org_id = active_org_id());

create policy "org members can insert"
  on library_items for insert
  with check (org_id = active_org_id() and created_by = auth.uid());

create policy "creator or admin can update"
  on library_items for update
  using (org_id = active_org_id() and (created_by = auth.uid() or is_org_admin()));

create policy "creator or admin can delete"
  on library_items for delete
  using (org_id = active_org_id() and (created_by = auth.uid() or is_org_admin()));
```

---

### State Management

Use React `useState` + `useEffect` for client state. No global store needed.

```typescript
// Page-level state in LibraryPage
const [activeTab, setActiveTab] = useState<LibraryItemType>('template')
const [category, setCategory] = useState<string>('All')
const [search, setSearch] = useState<string>('')
const [sort, setSort] = useState<'winRate' | 'useCount' | 'createdAt'>('winRate')
const [items, setItems] = useState<LibraryItem[]>([])
const [loading, setLoading] = useState(true)
const [error, setError] = useState<string | null>(null)
const [previewItem, setPreviewItem] = useState<LibraryItem | null>(null)
const [editItem, setEditItem] = useState<LibraryItem | null>(null)
const [showImport, setShowImport] = useState(false)
```

Filtering/sorting happens client-side on the `items` array after initial fetch — no re-fetch on filter change.

---

## Edge Cases & Error Handling

| Scenario | Behavior |
|---|---|
| `sentCount < 5` | Win rate badge hidden entirely — do not show "0%" |
| Empty tab | Show: "No [type]s yet. Create one or import from a file." with action button |
| Search returns nothing | Show: "No results for '[query]'" — clear X button to reset |
| Import: unsupported file type | Show inline error: "Only .md and .docx files are supported" |
| Import: file > 5MB | Show: "File too large. Maximum size is 5MB." |
| API failure on load | Show error state with "Try again" button — no skeleton flash |
| Delete: item has been used in sent proposals | Show warning: "This template has been used in 3 sent proposals. Deleting won't affect them." Require confirmation |
| "Use" with no active proposal | Open `/proposals/new?templateId=[id]` |
| Brain insight API fails | Banner does not render — fail silently |

---

## Files to Modify / Create

**Create:**
- `src/app/(seller)/library/page.tsx`
- `src/components/library/LibraryHeader.tsx`
- `src/components/library/LibraryTabs.tsx`
- `src/components/library/BrainInsightBanner.tsx`
- `src/components/library/LibraryFilters.tsx`
- `src/components/library/LibraryGrid.tsx`
- `src/components/library/LibraryCard.tsx`
- `src/components/library/PreviewModal.tsx`
- `src/components/library/EditMetadataModal.tsx`
- `src/components/library/ImportModal.tsx`
- `src/app/api/library/items/route.ts` (GET, POST)
- `src/app/api/library/items/[id]/route.ts` (PATCH, DELETE)
- `src/app/api/library/import/route.ts` (POST)
- `src/app/api/library/brain-insight/route.ts` (GET)
- `src/types/library.ts`
- `supabase/migrations/[timestamp]_add_library_items_table.sql`

**Modify:**
- `src/app/(seller)/layout.tsx` — ensure Library nav item routes to `/library`
- `src/components/nav/SellerNav.tsx` — add Library nav item if not present

---

## Design Specs

```
Brand palette:
  Navy:    #182848
  Gold:    #F7B844
  Cyan:    #0CB4EC
  Teal:    #2C84A8
  Green:   #28A444
  Red:     #DC3545

Typography:
  Page title: 28px, font-weight 800, letter-spacing -0.02em, color #182848
  Tab label: 13px, font-weight 700 (active) / 500 (inactive)
  Card title: 15px, font-weight 800, color #182848
  Card description: 12.5px, color #6b7280, line-height 1.5
  Win rate badge: 11px, font-weight 700
  Eyebrow: 9px, font-weight 700, letter-spacing 0.08em, uppercase, color #9ca3af

Spacing:
  Page padding: 28px
  Card padding: 18px
  Grid gap: 14px
  Between sections: 22px

Mini preview placeholder (inside card):
  Height: 4 lines of 6px-tall gray bars (#e5e7eb)
  Widths: 80%, 60%, 90%, 50%
  Border-radius: 3px
  Gap between bars: 4px
  Container: background #f4f5f7, border-radius 8px, padding 12px

Responsive grid:
  >768px: 3 columns
  480–768px: 2 columns
  <480px: 1 column
```

---

## Dependencies

No new packages. Use existing:
- `zod` — validation on API routes
- Supabase client — `src/lib/supabase/server.ts`
- Existing file upload pattern if present, else use native `FormData`

---

## Security Checklist

- [ ] All API routes validate `org_id` via RLS — never pass `org_id` from client
- [ ] `body` field: sanitize HTML on write, render as markdown on read (no raw HTML injection)
- [ ] Import: validate MIME type server-side (`text/markdown`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`)
- [ ] Import: max file size 5MB enforced server-side
- [ ] All string fields: max length enforced via Zod before DB write
- [ ] Tags: max 10, each max 30 chars, strip special chars
- [ ] Rate limit import endpoint: 20 uploads per hour per user

---

## Testing Checklist

- [ ] Library page loads with Proposal templates tab active
- [ ] All four tabs render correct count badges
- [ ] Win-rate badge hidden when `sentCount < 5`
- [ ] Win-rate badge color correct by tier (teal/gold/red)
- [ ] Category chips filter grid instantly
- [ ] Search filters on title, description, and tags
- [ ] Sort by win rate orders highest first
- [ ] Brain banner renders with correct copy
- [ ] Eye icon opens preview modal with full template body
- [ ] "Use" button navigates to new proposal with template pre-loaded
- [ ] "+ New template" opens blank editor
- [ ] Import accepts .md and .docx, rejects other types
- [ ] Edit metadata modal saves changes and re-renders card
- [ ] Delete shows confirmation, soft-deletes on confirm
- [ ] Empty state renders per tab
- [ ] Search no-results state renders with reset button
- [ ] Error state renders with retry
- [ ] 3-column → 2-column → 1-column grid at correct breakpoints
- [ ] All API routes return correct error shapes
- [ ] RLS prevents cross-org reads

---

## Out of Scope

- Marketplace / cross-seller sharing
- Template versioning / rollback
- Localization
- Template analytics (tracked in Analytics PRD)
- Rich text / WYSIWYG editor (markdown for now)

---

## Implementation Order (for Ralphy)

1. Create migration SQL + apply to dev DB
2. Create `src/types/library.ts`
3. Build `GET /api/library/items` and `POST /api/library/items`
4. Build `LibraryCard` and `LibraryGrid` with static mock data
5. Wire `LibraryPage` to real API — tabs, filters, sort
6. Add `BrainInsightBanner` with `GET /api/library/brain-insight`
7. Build `PreviewModal`
8. Build `EditMetadataModal` + `PATCH` route
9. Build `DELETE` route + confirmation dialog
10. Build `ImportModal` + `POST /api/library/import`
11. Responsive QA pass
12. Security + RLS validation pass
