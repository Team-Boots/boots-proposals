# PRD 02 — Pipeline (Seller Workspace) Redesign
**Product:** Boots Proposals · **Assigned to:** Ralphy 🤖
**Estimated Size:** Large (2 days)
**Priority:** High
**Branch:** `feature/pipeline-redesign`

---

## What & Why

Replace the flat Proposals list at `/pipeline` with a lifecycle-grouped, engagement-aware deal board. Sellers currently can't tell what's stuck, who's reading, or what to do next. This redesign groups proposals by stage group (Needs Attention / In-Flight / Closed-Won), adds a KPI strip, per-card engagement signals, quick filters, and a live-viewer indicator — so the seller knows exactly what to work on in under 5 seconds.

---

## Success Criteria

- [ ] Proposals grouped into three stage groups: Needs Your Attention / In-Flight / Closed-Won
- [ ] KPI strip shows: Open Value, Awaiting Signature, Signed This Month, Avg Time to Sign, View→Sign Rate
- [ ] Each card shows: stage pill, contract value, view count, days-since-updated, risk flag count
- [ ] Live viewer indicator ("VIEWING NOW" pulse dot) appears on active proposals
- [ ] Quick filters work: All / Live / RFP
- [ ] "+ New proposal" button navigates to proposal editor
- [ ] "Open →" on each card navigates to proposal detail
- [ ] Empty stage groups render with contextual empty message
- [ ] Responsive: collapses to card-stack on mobile
- [ ] KPI data fetched from real proposal records

---

## User Flow

1. Seller navigates to `/pipeline` — default landing page after login
2. Page loads with KPI strip at top, then three stage groups below
3. "Needs Your Attention" group is first — proposals in `review`, `changes`, `viewed` stages
4. Live-viewing indicator pulses on any proposal being viewed by buyer right now
5. Seller clicks a quick filter ("RFP") → only RFP-tagged proposals show across all groups
6. Seller clicks "Open →" on a card → navigates to `/proposals/[id]`
7. Seller clicks "+ New proposal" → navigates to `/proposals/new`
8. If a stage group has no proposals after filtering → show empty message for that group

---

## Technical Requirements

### Frontend

**Page file:** `src/app/(seller)/pipeline/page.tsx`

**Components to create:**
- `src/components/pipeline/KpiStrip.tsx` — 5-card KPI row, accepts `metrics: PipelineMetrics`
- `src/components/pipeline/StageGroupSection.tsx` — group label + count + card list
- `src/components/pipeline/ProposalRowCard.tsx` — single proposal row with all signals
- `src/components/pipeline/LiveViewerDot.tsx` — animated pulse dot + "VIEWING NOW" label
- `src/components/pipeline/RiskFlagBadge.tsx` — red "[N] risk flags" text
- `src/components/pipeline/PipelineFilters.tsx` — All / Live / RFP segmented control + Filter button

**Proposal row card layout (grid columns):**
```
[Title + client + next action] [Stage pill + risk] [Value] [Views + updated] [Open →]
gridTemplateColumns: 1fr 160px 130px 160px 110px
```

**Stage pill colors:**
```typescript
const STAGE_PILL_STYLES: Record<ProposalStage, { bg: string; color: string; dot: string }> = {
  draft:      { bg: '#f3f4f6', color: '#374151',   dot: '#9ca3af' },
  review:     { bg: '#fef3c7', color: '#92400e',   dot: '#f59e0b' },
  approved:   { bg: '#d1fae5', color: '#065f46',   dot: '#10b981' },
  sent:       { bg: '#dbeafe', color: '#1e3a8a',   dot: '#3b82f6' },
  viewed:     { bg: '#ede9fe', color: '#4c1d95',   dot: '#7c3aed' },
  changes:    { bg: '#fee2e2', color: '#7f1d1d',   dot: '#ef4444' },
  signed:     { bg: '#d1fae5', color: '#065f46',   dot: '#10b981' },
  deposit:    { bg: '#fef3c7', color: '#92400e',   dot: '#f59e0b' },
  onboarding: { bg: '#f0fdf4', color: '#14532d',   dot: '#22c55e' },
}
```

**Stage groups (in order):**
```typescript
const STAGE_GROUPS = [
  { id: 'attention', label: 'Needs your attention', labelColor: '#F7B844', stages: ['review', 'changes', 'viewed'] },
  { id: 'inflight',  label: 'In-flight',             labelColor: '#6b7280', stages: ['sent', 'approved', 'draft'] },
  { id: 'closed',    label: 'Closed-won',             labelColor: '#6b7280', stages: ['signed', 'deposit', 'onboarding'] },
]
```

**Live viewer logic:** proposal has `buyerActiveAt` timestamp within last 2 minutes → show pulse dot.

**Styling:**
```
Page background: #f4f5f7
Group label: font-size 11px, font-weight 700, letter-spacing 0.08em, uppercase
Group label color: #F7B844 for "Needs attention", #6b7280 for others
Card background: #ffffff
Card border-top: 1px solid #f3f4f6
Card hover: background #fafafa
Row padding: 14px 18px

KPI strip: 5 columns, gap 12px, marginBottom 22px
KPI card: background #fff, padding 14px 16px, border-radius 10px, border 1px solid #e5e7eb
KPI value: font-size 22px, font-weight 800, color #182848
KPI sub: font-size 11px, color #6b7280

Live dot: width 6px, height 6px, border-radius 9999, background #1d4ed8
         box-shadow: 0 0 0 4px rgba(29,78,216,0.2)
         animation: pulse 2s infinite
```

---

### Backend

**New API routes:**

#### `GET /api/pipeline/proposals`
```typescript
// Query params
type PipelineQuery = {
  filter?: 'all' | 'live' | 'rfp' | 'stuck' | 'high-value'
}

// Response
type PipelineResponse = {
  success: true
  data: ProposalPipelineItem[]
}

type ProposalPipelineItem = {
  id: string
  title: string
  clientId: string
  clientName: string
  stage: ProposalStage
  value: number
  updatedAt: string
  daysInStage: number
  viewCount: number
  isRfp: boolean
  isLive: boolean           // buyer active in last 2 minutes
  riskCount: number         // from Brain risk flags
  nextAction: string        // computed: contextual one-liner
  signerNames: string[]
}
```

#### `GET /api/pipeline/metrics`
```typescript
// Response
type PipelineMetrics = {
  openValue: number         // sum of all non-closed proposal values
  openCount: number
  awaitingSignatureCount: number
  awaitingSignatureValue: number
  signedThisMonthCount: number
  signedThisMonthValue: number
  avgTimeToSignHours: number
  viewToSignRate: number    // percentage, 0–100
  stuckCount: number        // proposals exceeding stage SLA
}
```

**Computed fields:**
- `daysInStage`: `(now - stageEnteredAt) / 86400000` — rounded to 1 decimal
- `nextAction`: server-side computed string based on stage + signals
  - `draft` → "Finish drafting scope"
  - `sent, views === 0` → "Awaiting first view"
  - `viewed, live` → "Buyer viewing right now"
  - `viewed, !live` → "Follow up — viewed [N] times"
  - `changes` → "Buyer requested changes"
  - `review, riskCount > 0` → "[N] mandatory items to review"
  - `signed` → "Deposit invoice sent"
  - `onboarding` → "Kickoff scheduled [date]"
- `isLive`: `buyerLastActiveAt > (now - 2min)`

---

### Data Model

```typescript
// src/types/pipeline.ts

type ProposalStage =
  | 'draft'
  | 'review'
  | 'approved'
  | 'sent'
  | 'viewed'
  | 'changes'
  | 'signed'
  | 'deposit'
  | 'onboarding'

interface ProposalPipelineItem {
  id: string
  title: string
  clientId: string
  clientName: string
  stage: ProposalStage
  value: number
  updatedAt: string
  daysInStage: number
  viewCount: number
  isRfp: boolean
  isLive: boolean
  riskCount: number
  nextAction: string
  signerNames: string[]
}

interface PipelineMetrics {
  openValue: number
  openCount: number
  awaitingSignatureCount: number
  awaitingSignatureValue: number
  signedThisMonthCount: number
  signedThisMonthValue: number
  avgTimeToSignHours: number
  viewToSignRate: number
  stuckCount: number
}
```

Reads from existing `proposals` table. Requires these columns to exist:
- `stage` (text)
- `stage_entered_at` (timestamptz)
- `buyer_last_active_at` (timestamptz, nullable)
- `is_rfp` (boolean)
- `total_value` (numeric)
- `view_count` (integer)

If any are missing, add a migration — confirm with Damara before running.

---

### State Management

```typescript
// Pipeline page state
const [filter, setFilter] = useState<'all' | 'live' | 'rfp'>('all')
const [proposals, setProposals] = useState<ProposalPipelineItem[]>([])
const [metrics, setMetrics] = useState<PipelineMetrics | null>(null)
const [loading, setLoading] = useState(true)
const [error, setError] = useState<string | null>(null)
```

Fetch both `GET /api/pipeline/proposals` and `GET /api/pipeline/metrics` on mount in parallel (`Promise.all`). Re-fetch proposals when filter changes.

---

## Edge Cases & Error Handling

| Scenario | Behavior |
|---|---|
| Stage group has 0 proposals (after filter) | Render group with: "No [group label] proposals. [contextual action]." — no card list |
| All groups empty after filter | Show: "No proposals match this filter." with reset button |
| Proposal has `riskCount === 0` | Hide risk badge entirely |
| `viewCount === 0` | Show "No views yet" in muted color |
| `isLive === true` | Show pulse dot + "VIEWING NOW" — poll `buyerLastActiveAt` every 30s |
| API error | Show error state with retry button — KPI strip shows dashes |
| `avgTimeToSign` = null (no signed proposals) | Show "—" |
| New proposal value = $0 | Show "$0" — do not hide |
| daysInStage > threshold | Show red days-badge — thresholds: draft 3d, review 2d, sent 5d, viewed 3d |

---

## Files to Modify / Create

**Create:**
- `src/app/(seller)/pipeline/page.tsx`
- `src/components/pipeline/KpiStrip.tsx`
- `src/components/pipeline/StageGroupSection.tsx`
- `src/components/pipeline/ProposalRowCard.tsx`
- `src/components/pipeline/LiveViewerDot.tsx`
- `src/components/pipeline/RiskFlagBadge.tsx`
- `src/components/pipeline/PipelineFilters.tsx`
- `src/app/api/pipeline/proposals/route.ts`
- `src/app/api/pipeline/metrics/route.ts`
- `src/types/pipeline.ts`

**Modify:**
- `src/app/(seller)/layout.tsx` — ensure Pipeline is default route
- `src/components/nav/SellerNav.tsx` — Pipeline nav item with proposal count badge

**Migration (if columns missing):**
- `supabase/migrations/[timestamp]_add_pipeline_columns.sql` — confirm with Damara before applying

---

## Design Specs

```
Page title: "Pipeline", 28px, font-weight 800, letter-spacing -0.02em
Subtitle: 14px, color #6b7280

Group header eyebrow: 11px, font-weight 700, uppercase, letter-spacing 0.06em
Group item count: 11px, color #9ca3af — "· [N]"

Risk flag text: font-size 11px, font-weight 600, color #c0392b

"VIEWING NOW" label:
  font-size 10px, color #1d4ed8, font-weight 700, letter-spacing 0.06em
  displayed inline with pulse dot

Stage pill dot: 6px circle, colored per stage
Stage pill text: 12px, font-weight 600

Mobile (<768px):
  KPI strip: 2-column grid (2 rows × 2 + 1)
  Proposal rows: stack vertically, hide gridTemplateColumns
  Show title + client + stage pill + value + "Open →"
  Hide: view count column, days column
```

---

## Dependencies

No new packages. Use existing:
- `zod` — API route validation
- Supabase server client — `src/lib/supabase/server.ts`
- Existing `ProposalStage` type if it exists — check `src/types/proposals.ts` first

---

## Security Checklist

- [ ] `GET /api/pipeline/proposals` — scoped to `active_org_id()` via RLS
- [ ] `GET /api/pipeline/metrics` — scoped to `active_org_id()` via RLS
- [ ] Filter param validated against allowlist via Zod (`enum(['all','live','rfp'])`)
- [ ] No raw SQL string interpolation — use parameterized Supabase queries
- [ ] `buyer_last_active_at` not exposed in public routes

---

## Testing Checklist

- [ ] Page loads with Needs Attention group first
- [ ] Each stage group renders correct proposals
- [ ] Stage pills render with correct colors
- [ ] Pulse dot appears on live proposals
- [ ] Risk flag badge shows correct count, hidden when 0
- [ ] KPI strip shows correct values from API
- [ ] Filter "RFP" shows only RFP proposals
- [ ] Filter "Live" shows only proposals with `isLive === true`
- [ ] "Open →" navigates to correct proposal detail page
- [ ] "+ New proposal" navigates to `/proposals/new`
- [ ] Empty group shows contextual message
- [ ] Error state shows with retry
- [ ] Mobile layout collapses correctly at 768px
- [ ] Days-in-stage badge turns red at threshold

---

## Out of Scope

- Drag-to-advance stage (future — inline stage transitions)
- Multi-seller team view
- Kanban column layout (list view only for now)
- Forecasting (Analytics PRD)
- Keyboard nav (`j`/`k`) — future enhancement
