# PRD 06 — Analytics
**Product:** Boots Proposals · **Surface:** Seller workspace (new top-nav item)
**Assigned to:** Ralphy 🤖
**Estimated Size:** Large (3–4 days)
**Priority:** High — depends on PRDs 01–05 shipping first
**Branch:** `feature/analytics`

---

## What & Why

The portal already produces a rich event stream — proposals sent, viewed, commented on, signed, paid, onboarded — but none of it surfaces back as actionable insight. Sellers currently can't answer: "Which template is winning?" or "Why are deals stalling at Sent?" This PRD builds a single Analytics page with five ordered sections, each chart paired with a Brain-written takeaway, so every number comes with a directive — not just data.

**Design principle enforced throughout:** Every chart pairs with a Brain takeaway card. A chart alone is data slop. A chart + "Hospitality wins 2× more than retail — concentrate there" is insight.

---

## Success Criteria

- [ ] Analytics route `/analytics` added to seller nav
- [ ] Top KPI strip: Signed Contracts, Win Rate, Avg Cycle Time, Deposit Capture, Active Pipeline
- [ ] Brain "Ask anything" bar renders at top and accepts natural language queries
- [ ] Section 01 — Pipeline funnel: waterfall chart + cycle time table + stuck deal list + forecast
- [ ] Section 02 — Signed contracts: monthly bar chart + industry breakdown table + reasons signed/lost + Brain takeaways
- [ ] Section 03 — Template performance: leaderboard table sorted by win rate + Brain takeaway
- [ ] Section 04 — Client intelligence: LTV cohort table + at-risk list + repeat-buy candidates
- [ ] Section 05 — Money flow: deposit capture rate + time-from-sign-to-cash + receivables aging
- [ ] Date range picker: 30d / 90d / YTD / All (default 90d)
- [ ] Scope toggle: All / Mine / Single client
- [ ] Export to PDF button (generates and downloads single PDF)
- [ ] All charts are real data from existing Supabase tables
- [ ] Brain takeaway cards are AI-generated on page load and cached 1 hour

---

## User Flow

1. Seller clicks "Reports" or "Analytics" in nav → `/analytics`
2. Page loads with 90d date range pre-selected
3. Top KPI strip loads (skeleton → real data)
4. Brain "Ask anything" bar at top — placeholder: "Why am I losing dental deals?"
5. Five sections render sequentially with skeleton loading per section
6. Each section has chart(s) on the left, Brain takeaway card on the right (or below on mobile)
7. Stuck deals table shows with one-click "Nudge" action per row
8. Seller changes date range → all sections re-fetch
9. Seller types in Brain bar → Brain responds with natural language answer
10. Seller clicks "Export" → full PDF generated, download triggered

---

## Technical Requirements

### Frontend

**Page file:** `src/app/(seller)/analytics/page.tsx`

**Components to create:**
- `src/components/analytics/AnalyticsHeader.tsx` — title, date range picker, scope toggle, export button
- `src/components/analytics/KpiStrip.tsx` — 5 KPI cards (different from Pipeline KpiStrip — analytics-specific metrics)
- `src/components/analytics/BrainQueryBar.tsx` — text input + submit, shows Brain response inline
- `src/components/analytics/AnalyticsSection.tsx` — reusable wrapper: section number, title, subtitle, slot for chart(s) + Brain card
- `src/components/analytics/BrainTakeawayCard.tsx` — navy card with B avatar + insight text
- `src/components/analytics/PipelineFunnelChart.tsx` — waterfall/funnel with conversion % arrows between stages
- `src/components/analytics/CycleTimeTable.tsx` — stage + median days + P90 days
- `src/components/analytics/StuckDealsList.tsx` — deals exceeding SLA, with Nudge button
- `src/components/analytics/ForecastCard.tsx` — projected closed-won this quarter
- `src/components/analytics/SignedRevenueChart.tsx` — monthly bar chart (prior period muted + current gold)
- `src/components/analytics/IndustryBreakdown.tsx` — horizontal bars + revenue amount
- `src/components/analytics/ReasonsTable.tsx` — reasons signed (left) + reasons lost (right)
- `src/components/analytics/TemplateLeaderboard.tsx` — table: template, used, sent, win rate progress bar, avg deal, open link
- `src/components/analytics/LtvCohortTable.tsx` — whale/high/mid/low tiers + client count + revenue
- `src/components/analytics/AtRiskClientsList.tsx` — at-risk clients + LTV + days since touch + Nudge button
- `src/components/analytics/MoneyFlowSection.tsx` — deposit capture rate meter + aging table

**Chart library:** Use `recharts` (confirm already in project). Do NOT install a different charting library without asking.

**Funnel chart implementation:**
```typescript
// PipelineFunnelChart: custom SVG waterfall, not a standard recharts component
// Stages: Generated → Reviewed → Sent → Viewed → Signed → Paid → Onboarded
// Each stage: a trapezoid bar, colored differently:
//   Generated/Reviewed: gray (#e5e7eb)
//   Sent: dark (#182848)
//   Viewed: blue (#3b82f6)
//   Signed: teal (#10b981)
//   Paid: gold (#F7B844)
//   Onboarded: orange (#f59e0b)
// Conversion % shown above arrow between each stage: "{X}% →" in appropriate color
// Count shown inside each bar (font-size 18px, font-weight 700, white)
// Stage label below each bar (font-size 11px, color #6b7280)
```

**Monthly bar chart:**
```typescript
// recharts BarChart, two data series:
//   Prior period bars: color #e5e7eb
//   Last 90d bars: color #F7B844 for last 3 months (most recent), #182848 for earlier
// X axis: month abbreviations (J, F, M, A...)
// Y axis: dollar values
// Toggle: $ amount vs # count (button group top-right)
```

**Template leaderboard win rate bar:**
```typescript
// Inline progress bar using div:
// Container: background #e5e7eb, border-radius 9999px, height 4px, width 120px
// Fill: width = `${winRate}%`, background colored by tier:
//   >= 80%: #10b981
//   60–79%: #F7B844
//   < 60%: #ef4444
// Win rate % shown as text next to bar
```

**Brain query bar:**
```typescript
// On submit: POST /api/analytics/brain-query { question: string, dateRange, scope }
// Response streams as text (if streaming is available) or single response
// Rendered below input as Brain response card (same navy card style as BrainTakeawayCard)
// Max 3 queries per page load — after 3: "Open a full conversation with Brain →" link
```

**Styling:**
```
Page background: #f4f5f7
Page padding: 28px
Max content width: 1200px

Section layout: display grid, gridTemplateColumns: 1fr 320px, gap 24px (desktop)
  Right column: Brain takeaway card (fixed 320px)
  Mobile: stack, chart first then Brain card

KPI strip: 5 columns, gap 12px
KPI card: same style as Pipeline (background #fff, border #e5e7eb, border-radius 10px, padding 14px 16px)
KPI improvement: font-size 11px, color #10b981, starts with ">"
KPI decline: font-size 11px, color #ef4444

Brain query bar:
  background: #182848, border-radius 10px, padding: 14px 18px
  Input: background rgba(255,255,255,0.1), color #fff, border none, font-size 13px
  Placeholder: rgba(255,255,255,0.4)
  Submit: "⌘K" or "Ask →" button — gold

Brain takeaway card:
  background: #182848, border-radius 12px, padding 18px
  "BRAIN TAKEAWAY" label: font-size 10px, color #F7B844, font-weight 700, letter-spacing 0.08em
  Body: font-size 13px, line-height 1.55, color rgba(255,255,255,0.9)
  Bold emphasis within body: color #ffffff

Section number + title:
  Number: font-size 13px, color #F7B844, font-weight 700
  Title: font-size 20px, font-weight 800, color #182848
  Subtitle: font-size 13px, color #6b7280

Template leaderboard header: font-size 9px, uppercase, letter-spacing 0.08em, color #9ca3af
Leaderboard row: padding 12px 0, border-bottom 1px solid #f3f4f6
Template name: font-size 14px, font-weight 600
"Open →": font-size 12px, color #F7B844, font-weight 600

Stuck deals row:
  Urgent (>2x SLA): background rgba(220,53,69,0.05)
  Nudge button: ghost btn, font-size 12px

Date range picker:
  4 buttons: 30d / 90d / YTD / All
  Active: background #182848, color #fff
  Inactive: background #fff, border 1px solid #e5e7eb, color #374151

At-risk clients red dot: 8px circle, background #ef4444
Repeat-buy candidate gold dot: 8px circle, background #F7B844
```

---

### Backend

**New API routes:**

#### `GET /api/analytics/kpis`
```typescript
type AnalyticsKpiQuery = {
  dateRange: '30d' | '90d' | 'ytd' | 'all'
  scope: 'all' | 'mine'
}

type AnalyticsKpiResponse = {
  success: true
  data: {
    signedContracts: { count: number; revenue: number; vsPrior: number }
    winRate: { value: number; sent: number; signed: number; vsPrior: number }
    avgCycleTimeDays: { value: number; vsPrior: number }
    depositCaptureRate: { value: number; vsPrior: number }
    activePipeline: { value: number; stuckValue: number; openCount: number }
  }
}
// vsPrior: percentage change vs prior equivalent period (positive = improvement)
```

#### `GET /api/analytics/funnel`
```typescript
type FunnelResponse = {
  success: true
  data: {
    stages: {
      stage: string
      count: number
      conversionFromPrev: number | null   // null for first stage
    }[]
    cycleTime: {
      stage: string
      medianDays: number
      p90Days: number
    }[]
    stuckDeals: {
      id: string
      title: string
      clientName: string
      stage: string
      daysInStage: number
      slaThresholdDays: number
      value: number
    }[]
    forecast: {
      projectedClosedWon: number   // dollar value this quarter
      projectedCount: number
      confidence: 'high' | 'medium' | 'low'
    }
  }
}
```

#### `GET /api/analytics/signed-contracts`
```typescript
type SignedContractsResponse = {
  success: true
  data: {
    totalRevenue: number
    byMonth: {
      month: string     // "2025-01"
      revenue: number
      count: number
      isPriorPeriod: boolean
    }[]
    byIndustry: {
      industry: string
      revenue: number
      count: number
      barWidthPct: number   // relative to max
    }[]
    topReasonsWon: { reason: string; count: number }[]
    topReasonsLost: { reason: string; count: number }[]
    timeToSign: {
      medianDays: number
      fastestDays: number
      slowestDays: number
    }
  }
}
```

#### `GET /api/analytics/templates`
```typescript
type TemplateAnalyticsResponse = {
  success: true
  data: {
    leaderboard: {
      id: string
      title: string
      isTopPerformer: boolean    // true for highest win rate
      usedCount: number
      sentCount: number
      winRate: number | null     // null if sentCount < 5
      avgDealSize: number
    }[]
  }
}
// Sorted by winRate descending (nulls last)
```

#### `GET /api/analytics/clients`
```typescript
type ClientAnalyticsResponse = {
  success: true
  data: {
    ltvCohorts: {
      label: string       // "Whales · $25K+"
      tier: 'whale' | 'high' | 'mid' | 'low'
      clientCount: number
      totalRevenue: number
      barColor: string    // hex
    }[]
    atRisk: {
      id: string
      name: string
      daysSinceTouch: number
      ltv: number
    }[]
    repeatBuyCandidates: {
      id: string
      name: string
      contractEndsDays: number   // days until contract ends
      ltv: number
    }[]
  }
}
```

#### `GET /api/analytics/money`
```typescript
type MoneyAnalyticsResponse = {
  success: true
  data: {
    depositCaptureRate: number          // percentage 0–100
    depositCaptureRateVsPrior: number   // pp change
    timeFromSignToCash: {
      medianDays: number
      trend: 'improving' | 'worsening' | 'stable'
      byMonth: { month: string; medianDays: number }[]
    }
    outstandingReceivables: {
      total: number
      aging: {
        bucket: '0–30d' | '31–60d' | '61–90d' | '90d+'
        amount: number
        count: number
      }[]
    }
  }
}
```

#### `POST /api/analytics/brain-insights`
```typescript
// Called once on page load — generates all Brain takeaways for the current view
type BrainInsightsBody = {
  dateRange: '30d' | '90d' | 'ytd' | 'all'
  scope: 'all' | 'mine'
  // Summary data snapshots for Brain to use:
  funnelSummary: string   // e.g. "Sent→Viewed: 92%, Signed→Paid: 78%"
  topTemplate: string
  topIndustry: string
}

type BrainInsightsResponse = {
  success: true
  data: {
    funnel: string        // Brain takeaway for section 01
    contracts: string     // Brain takeaway for section 02
    templates: string     // Brain takeaway for section 03
    clients: string       // Brain takeaway for section 04
    money: string         // Brain takeaway for section 05
  }
}
// Cache: store in memory or KV for 1 hour per (orgId + dateRange + scope) key
```

#### `POST /api/analytics/brain-query`
```typescript
type BrainQueryBody = {
  question: string        // max 300 chars
  dateRange: '30d' | '90d' | 'ytd' | 'all'
  scope: 'all' | 'mine'
}

type BrainQueryResponse = {
  success: true
  data: {
    answer: string
  }
}
// Server-side: build context from analytics data, call Anthropic API, return answer
// Rate limit: 10 queries per user per hour
```

#### `GET /api/analytics/nudge/[proposalId]`
```typescript
// Called when seller clicks Nudge on a stuck deal
// Sends pre-written follow-up email to buyer via Resend
// Response: { success: true, message: 'Nudge sent to [buyer email]' }
```

**Export to PDF:**
```typescript
// GET /api/analytics/export?dateRange=90d&scope=all
// Server-side: gather all analytics data → generate PDF using existing PDF skill/library
// Return: application/pdf with Content-Disposition: attachment; filename="analytics-[date].pdf"
```

---

### Data Model

No new tables required. All data sourced from existing:
- `proposals` — stage, value, timestamps, `sent_at`, `signed_at`, `deposited_at`
- `proposal_events` — event stream (or equivalent events table — check actual table name)
- `clients` — LTV, `last_touch_at`, industry
- `library_items` — use count, sent count, signed count (added in PRD 01)
- `deposits` — amounts, captured timestamps (added in PRD 04)

**If `proposal_events` table doesn't exist yet:** check what event logging exists before building analytics queries. Flag to Damara if events aren't being logged.

---

### State Management

```typescript
// Analytics page state
const [dateRange, setDateRange] = useState<'30d' | '90d' | 'ytd' | 'all'>('90d')
const [scope, setScope] = useState<'all' | 'mine'>('all')
const [kpis, setKpis] = useState<AnalyticsKpis | null>(null)
const [brainInsights, setBrainInsights] = useState<BrainInsights | null>(null)
const [brainQuery, setBrainQuery] = useState<string>('')
const [brainQueryResult, setBrainQueryResult] = useState<string | null>(null)
const [brainQueryCount, setBrainQueryCount] = useState<number>(0)
// Each section loads independently — section-level loading state
```

Fetch strategy: KPIs + Brain insights on mount in parallel. Five section APIs load in parallel after KPIs resolve. On date range change: all 6 data APIs re-fetch, Brain insights re-fetch.

---

## Edge Cases & Error Handling

| Scenario | Behavior |
|---|---|
| Section API fails | Show error state per section with retry — don't fail entire page |
| No data for date range | Show: "No data for this period." with empty state illustration |
| `sentCount < 5` on template | Hide win rate in leaderboard — show "—" |
| Brain insights API fails | Hide Brain takeaway cards — do not show error to user |
| Brain query > 3 per load | Disable input, show: "Upgrade to Pro for unlimited queries →" or just limit silently |
| Export PDF fails | Show: "PDF export failed. Try again." toast |
| Funnel stage count = 0 | Still render bar at minimum visible height (4px) |
| Win rate = 100% | Render green bar full-width — valid data |
| Stuck deal Nudge fails | Show: "Couldn't send nudge. Try again." inline error |

---

## Files to Modify / Create

**Create:**
- `src/app/(seller)/analytics/page.tsx`
- `src/components/analytics/AnalyticsHeader.tsx`
- `src/components/analytics/KpiStrip.tsx` (analytics version)
- `src/components/analytics/BrainQueryBar.tsx`
- `src/components/analytics/AnalyticsSection.tsx`
- `src/components/analytics/BrainTakeawayCard.tsx`
- `src/components/analytics/PipelineFunnelChart.tsx`
- `src/components/analytics/CycleTimeTable.tsx`
- `src/components/analytics/StuckDealsList.tsx`
- `src/components/analytics/ForecastCard.tsx`
- `src/components/analytics/SignedRevenueChart.tsx`
- `src/components/analytics/IndustryBreakdown.tsx`
- `src/components/analytics/ReasonsTable.tsx`
- `src/components/analytics/TemplateLeaderboard.tsx`
- `src/components/analytics/LtvCohortTable.tsx`
- `src/components/analytics/AtRiskClientsList.tsx`
- `src/components/analytics/MoneyFlowSection.tsx`
- `src/app/api/analytics/kpis/route.ts`
- `src/app/api/analytics/funnel/route.ts`
- `src/app/api/analytics/signed-contracts/route.ts`
- `src/app/api/analytics/templates/route.ts`
- `src/app/api/analytics/clients/route.ts`
- `src/app/api/analytics/money/route.ts`
- `src/app/api/analytics/brain-insights/route.ts`
- `src/app/api/analytics/brain-query/route.ts`
- `src/app/api/analytics/nudge/[proposalId]/route.ts`
- `src/app/api/analytics/export/route.ts`
- `src/types/analytics.ts`

**Modify:**
- `src/components/nav/SellerNav.tsx` — add Analytics/Reports nav item
- `src/app/(seller)/layout.tsx` — ensure route exists

---

## Design Specs

```
Page max-width: 1200px, margin 0 auto, padding 28px

Section grid (desktop, >1024px):
  Chart area: 1fr
  Brain card: 320px
  Gap: 24px

Section grid (tablet, 768–1024px):
  Chart area: 1fr
  Brain card: 260px

Mobile (<768px):
  Single column — chart full-width, Brain card below

KPI strip: 5 columns desktop, 2 columns mobile (5th card spans full width)
KPI card delta: ">" prefix + green/red color + "vs prior 90d" sublabel

Funnel chart:
  Total width: 100% of container
  Each stage bar: flex-basis calculated from count proportion
  Min bar height: 40px (even for small counts)
  Bar labels inside: white, centered
  Conversion arrows: font-size 11px, above connector line

Template leaderboard gold star: ★ symbol, color #F7B844, shown next to top performer name

LTV cohort tier colors:
  Whale ($25K+): color #F7B844
  High ($10–25K): color #182848
  Mid ($5–10K): color #0CB4EC
  Low (<$5K): color #9ca3af

Aging bucket colors:
  0–30d: #10b981
  31–60d: #F7B844
  61–90d: #f97316
  90d+: #ef4444
```

---

## Dependencies

No new packages. Use:
- `recharts` — for bar charts (confirm in project)
- Anthropic SDK — already in project for Brain features
- Existing PDF export library/pattern

---

## Security Checklist

- [ ] All analytics routes scoped to `active_org_id()` — no cross-org data leakage
- [ ] Brain query: `question` field sanitized, max 300 chars enforced via Zod
- [ ] Brain query rate limit: 10 per user per hour — store count in server-side session or KV
- [ ] Nudge endpoint: validate `proposalId` belongs to seller's org before sending email
- [ ] Export PDF: generated server-side only — no client-side PDF of sensitive data
- [ ] Brain insights: never include raw Supabase query results in Anthropic prompt — summarize only
- [ ] Analytics data: round revenue figures to nearest dollar — no cent-level precision in Brain prompts

---

## Testing Checklist

- [ ] Analytics route accessible from nav
- [ ] KPI strip loads with real data, shows trend indicators
- [ ] Date range picker re-fetches all sections
- [ ] Scope toggle filters to "Mine" correctly
- [ ] Section 01: funnel renders with correct stage counts and conversion percentages
- [ ] Section 01: stuck deals table renders, Nudge button sends email
- [ ] Section 01: cycle time table renders median + P90
- [ ] Section 02: monthly bar chart renders with prior period comparison
- [ ] Section 02: industry breakdown bars correct widths
- [ ] Section 02: reasons signed/lost render as lists
- [ ] Section 03: template leaderboard sorted by win rate
- [ ] Section 03: win rate bar colors correct by tier
- [ ] Section 03: win rate hidden (shows "—") when sentCount < 5
- [ ] Section 03: gold star on top performer
- [ ] Section 04: LTV cohorts show tier colors
- [ ] Section 04: at-risk clients show days since touch
- [ ] Section 05: deposit capture rate meter renders
- [ ] Section 05: receivables aging shows correct bucket colors
- [ ] All sections show Brain takeaway cards
- [ ] Brain query bar accepts input, returns response
- [ ] Brain query disabled after 3 (or rate-limited)
- [ ] Export PDF generates and downloads
- [ ] Empty data state per section renders correctly
- [ ] API error state per section renders with retry
- [ ] Mobile: all sections stack, charts readable on 375px

---

## Out of Scope

- Real-time dashboards (poll every 5 min is sufficient)
- Predictive ML beyond simple trend extrapolation
- Multi-seller leaderboards
- External BI tool sync (Looker, Tableau)
- Section-level PDF export (full page only)
- Saved analytics views / bookmarks
