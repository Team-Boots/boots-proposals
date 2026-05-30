# PRD 05 — Closed-Won Onboarding Handoff
**Product:** Boots Proposals · **Surface:** Buyer flow (post-payment) + Seller workspace
**Assigned to:** Ralphy 🤖
**Estimated Size:** Large (2 days)
**Priority:** High
**Branch:** `feature/onboarding-handoff`

---

## What & Why

The moment after a buyer signs and pays is the highest-engagement moment in the entire deal cycle — and today it gets wasted with a generic "thank you" screen. The seller then spends the next week chasing kickoff availability, project contacts, and asset access via email. This PRD replaces the Done step with a structured onboarding handoff that captures kickoff date preference, primary point-of-contact, asset uploads, and intake answers — all while buyer motivation is at its peak.

---

## Success Criteria

- [ ] Done step replaced with a structured 3-part handoff: Kickoff Scheduling + Intake Form + Assets
- [ ] Kickoff scheduling shows 3 date slots from seller's availability (seller-configured)
- [ ] Buyer can book a kickoff slot inline — triggers calendar invite to both parties
- [ ] Primary point-of-contact field (may differ from signer)
- [ ] Tech stack / asset access fields driven by proposal type
- [ ] Project-specific intake questions configurable per proposal template
- [ ] Asset uploader: logo, brand guide, credentials — max 50MB per file, stored to Supabase Storage
- [ ] Optional welcome video renders inline (seller-uploaded MP4 or YouTube URL)
- [ ] Receipt + signed contract download available on page
- [ ] Skipping intake: buyer can skip; seller receives notification to follow up
- [ ] Seller side: handoff data lands in new `onboarding` stage card with checklist
- [ ] Calendar invite sent to both parties on kickoff booking (via Google Calendar API or Resend-based ICS)

---

## User Flow

### Buyer (post-payment)
1. Done/payment success fires → route renders Onboarding Handoff page
2. Page shows: "We're on, [Name]. Welcome to Boots." hero section
3. Below: three card sections in vertical stack
   - **Card 1: Book your kickoff** — 3 date buttons, buyer clicks one → "Confirmed!" state
   - **Card 2: Project intake** — form fields driven by proposal type + template questions
   - **Card 3: Drop your assets** — file uploader with labeled slots
4. Optional welcome video autoplays (muted) if seller provided one
5. Buyer fills intake form + uploads assets → clicks "Submit & finish"
6. Receipt + PDF download links at bottom always visible
7. If buyer clicks "Skip for now" → shows: "No worries — [Seller] will follow up with next steps." + receipt links

### Seller
1. Proposal moves to `onboarding` stage immediately after deposit confirmed
2. In Pipeline, proposal card shows stage "Onboarding" + kickoff date (if booked)
3. Seller sees new Onboarding card in Pipeline detail view with checklist:
   - [x] Signed
   - [x] Deposit received
   - [ ] Kickoff booked — shows "Not yet" or date
   - [ ] Intake form submitted
   - [ ] Assets uploaded
4. Seller receives notification (email via Resend) when buyer completes handoff

---

## Technical Requirements

### Frontend

**Route:** `src/app/sign/[proposalId]/onboarding/page.tsx` — rendered after payment success

**Components to create:**
- `src/components/onboarding/HandoffPage.tsx` — orchestrator, renders hero + 3 cards + receipt section
- `src/components/onboarding/HandoffHero.tsx` — "We're on, [Name]" hero section
- `src/components/onboarding/KickoffScheduler.tsx` — 3 date slot buttons, booking confirmation state
- `src/components/onboarding/IntakeForm.tsx` — dynamic form driven by `intakeQuestions: IntakeQuestion[]`
- `src/components/onboarding/AssetUploader.tsx` — multi-slot file uploader with labels
- `src/components/onboarding/WelcomeVideo.tsx` — conditional video player (MP4 or YouTube embed)
- `src/components/onboarding/WhatHappensNext.tsx` — visual stepper of seller's onboarding plan
- `src/components/onboarding/ReceiptLinks.tsx` — download signed PDF + receipt links
- `src/components/onboarding/SellerOnboardingCard.tsx` — seller-side checklist card in Pipeline detail

**KickoffScheduler behavior:**
```typescript
interface KickoffSlot {
  id: string
  label: string       // "Tuesday, May 13 · 2:00 PM CT"
  isoDatetime: string // "2025-05-13T14:00:00-05:00"
}

// Props: slots: KickoffSlot[], onBook: (slotId: string) => Promise<void>
// After booking: slot turns gold, shows "✓ Confirmed — you'll receive a calendar invite"
// All other slots dim
```

**IntakeForm field types:**
```typescript
type IntakeFieldType = 'text' | 'textarea' | 'select' | 'multiselect' | 'url' | 'email' | 'checkbox'

interface IntakeQuestion {
  id: string
  label: string
  type: IntakeFieldType
  required: boolean
  placeholder?: string
  options?: string[]    // for select/multiselect
  helpText?: string
}
```

**AssetUploader slots (driven by proposal type):**
```typescript
// Default slots always shown:
const DEFAULT_ASSET_SLOTS: AssetSlot[] = [
  { id: 'logo', label: 'Logo files', hint: 'SVG, PNG, or AI — all variations', accept: '.svg,.png,.ai,.zip' },
  { id: 'brand', label: 'Brand guide', hint: 'PDF or Figma link', accept: '.pdf' },
]

// Additional slots driven by proposal type:
// 'web' proposal type: + { id: 'cms_access', label: 'CMS or hosting login', type: 'text', hint: 'WordPress admin URL' }
// 'email' proposal type: + { id: 'email_platform', label: 'Email platform login', type: 'text' }
// etc.

interface AssetSlot {
  id: string
  label: string
  hint: string
  accept: string        // file MIME types or extensions
  inputType?: 'file' | 'text' | 'url'   // default 'file'
}
```

**Styling:**
```
Page background: linear-gradient(135deg, #182848 0%, #1a2942 100%)
Page padding: 24px, max-width 680px, margin 0 auto

Hero section:
  "SIGNED · PAID · KICKING OFF" eyebrow: gold #F7B844, 11px, letter-spacing 0.08em
  Headline: "We're on, [Name]. Welcome to Boots." 36px, font-weight 800, color #ffffff
  Subtext: 15px, color rgba(255,255,255,0.75), line-height 1.6

Section cards: background rgba(255,255,255,0.06), border 1px solid rgba(255,255,255,0.12)
  border-radius: 14px, padding 24px, margin-bottom 16px
Section card on white pages: background #ffffff, border 1px solid #e5e7eb, border-radius 12px

Card section label: color #F7B844, font-size 11px, font-weight 700, letter-spacing 0.08em

Kickoff slot button (unselected):
  background: rgba(255,255,255,0.08), border 1px solid rgba(255,255,255,0.2)
  color: #ffffff, border-radius 10px, padding 14px 18px, font-size 14px, font-weight 600

Kickoff slot button (selected):
  background: #F7B844, border-color: #F7B844, color: #182848

Intake form labels: color rgba(255,255,255,0.7), font-size 12px, font-weight 600
Intake form inputs:
  background: rgba(255,255,255,0.08), border 1px solid rgba(255,255,255,0.2)
  color: #ffffff, border-radius 8px, padding 12px 14px, font-size 14px

Asset uploader drop zone:
  border: 2px dashed rgba(255,255,255,0.3), border-radius 10px, padding 20px
  text: "Drop files here or click to browse" — rgba(255,255,255,0.6)
  On drag-over: border-color #F7B844, background rgba(247,184,68,0.08)
  Uploaded file: filename + size + remove X

Primary CTA: "Submit & finish"
  background: #F7B844, color: #182848, border-radius: 9999px
  padding: 16px 28px, font-size 15px, font-weight 700, full-width on mobile

Skip link: "Skip for now →" — font-size 13px, color rgba(255,255,255,0.5), underline, centered below CTA

Receipt section (always visible, below skip):
  Separated by divider
  Two ghost buttons: "Download signed PDF" + "View receipt"
  Button color: white text, rgba(255,255,255,0.2) border
```

---

### Backend

**New API routes:**

#### `GET /api/onboarding/[proposalId]`
```typescript
// Returns all onboarding config for this proposal
type OnboardingConfigResponse = {
  success: true
  data: {
    buyerName: string
    proposalTitle: string
    sellerName: string
    depositPaid: number         // in cents
    totalValue: number          // in cents
    kickoffSlots: KickoffSlot[]
    intakeQuestions: IntakeQuestion[]
    assetSlots: AssetSlot[]
    welcomeVideoUrl: string | null
    onboardingPlan: OnboardingPlanStep[]
    existingResponse: OnboardingResponse | null  // if buyer already submitted
  }
}

interface KickoffSlot {
  id: string
  label: string
  isoDatetime: string
  isBooked: boolean
}

interface OnboardingPlanStep {
  id: string
  when: string          // "Within 1 hour"
  description: string   // "Calendar invite for kickoff"
}
```

#### `POST /api/onboarding/[proposalId]/kickoff`
```typescript
// Books a kickoff slot
type BookKickoffBody = {
  slotId: string
}

// Server-side:
// 1. Validate slotId is one of the available slots for this proposal
// 2. Mark slot as booked in proposal_kickoff_slots table
// 3. Send calendar invite via ICS email (Resend) to both buyer and seller
// 4. Update onboarding_responses.kickoff_slot_id
// 5. Return confirmed slot details

// Response: { success: true, data: { confirmedSlot: KickoffSlot } }
```

#### `POST /api/onboarding/[proposalId]/submit`
```typescript
// Submits full intake form + assets
type SubmitOnboardingBody = {
  primaryContact: {
    name: string
    email: string
    phone?: string
  }
  answers: {
    questionId: string
    value: string | string[]
  }[]
  assetUrls: {
    slotId: string
    url: string       // Supabase Storage URL after upload
  }[]
  skipped: boolean
}

// Server-side:
// 1. Validate proposalId and buyer session
// 2. Save to onboarding_responses table
// 3. If skipped: send seller notification email via Resend
// 4. If not skipped: send seller success notification
// 5. Return: { success: true }
```

#### `POST /api/onboarding/assets/upload`
```typescript
// Generates Supabase Storage presigned upload URL
type AssetUploadBody = {
  proposalId: string
  slotId: string
  filename: string
  contentType: string
  sizeBytes: number
}

// Validate: sizeBytes <= 52428800 (50MB)
// Validate: contentType in allowed list
// Generate presigned URL for: onboarding-assets/[orgId]/[proposalId]/[slotId]/[filename]
// Response: { success: true, data: { uploadUrl: string, storageUrl: string } }
```

**ICS calendar invite (sent via Resend):**
```typescript
// Generate ICS content server-side
const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
DTSTART:${formatIcsDate(slot.isoDatetime)}
DTEND:${formatIcsDate(addHour(slot.isoDatetime))}
SUMMARY:Kickoff: ${proposal.title}
DESCRIPTION:Boots On The Ground AI kickoff call
ORGANIZER:mailto:${seller.email}
ATTENDEE:mailto:${buyer.email}
END:VEVENT
END:VCALENDAR`

// Attach as .ics to Resend email to both buyer and seller
```

---

### Data Model

```typescript
// src/types/onboarding.ts

interface OnboardingResponse {
  id: string
  proposalId: string
  orgId: string
  buyerEmail: string
  primaryContact: {
    name: string
    email: string
    phone?: string
  }
  kickoffSlotId: string | null
  answers: { questionId: string; value: string | string[] }[]
  assetUrls: { slotId: string; url: string }[]
  skipped: boolean
  submittedAt: string | null
  createdAt: string
}
```

```sql
-- Migration: add_onboarding_tables.sql

create table proposal_kickoff_slots (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references proposals(id) on delete cascade,
  org_id uuid not null references orgs(id),
  label text not null,
  iso_datetime timestamptz not null,
  is_booked boolean not null default false,
  booked_at timestamptz,
  created_at timestamptz not null default now()
);

create index on proposal_kickoff_slots(proposal_id);

create table onboarding_responses (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references proposals(id) on delete cascade unique,
  org_id uuid not null references orgs(id),
  buyer_email text not null,
  primary_contact_name text,
  primary_contact_email text,
  primary_contact_phone text,
  kickoff_slot_id uuid references proposal_kickoff_slots(id),
  answers jsonb not null default '[]',
  asset_urls jsonb not null default '[]',
  skipped boolean not null default false,
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);

create index on onboarding_responses(proposal_id);
create index on onboarding_responses(org_id);

-- RLS: seller can read, buyer session (no auth) via service role only
alter table onboarding_responses enable row level security;
alter table proposal_kickoff_slots enable row level security;

create policy "org members read kickoff slots"
  on proposal_kickoff_slots for select using (org_id = active_org_id());

create policy "org members read onboarding responses"
  on onboarding_responses for select using (org_id = active_org_id());
```

Required additions to `proposals` table:
```sql
alter table proposals
  add column if not exists welcome_video_url text,
  add column if not exists onboarding_plan jsonb not null default '[]';
-- onboarding_plan: [{ id, when, description }]
```

---

## Edge Cases & Error Handling

| Scenario | Behavior |
|---|---|
| Buyer skips form | Save `skipped: true`, show receipt links, send seller follow-up notification |
| Buyer books kickoff then wants to change | "Change slot" link appears after booking — re-opens slot selector, cancels old ICS, sends new invite |
| Kickoff slot already booked by someone else | Show: "This slot was just taken. Please choose another." |
| File upload > 50MB | Show: "File too large. Maximum size is 50MB." |
| Unsupported file type | Show: "Unsupported file type. Accepted: [list]" |
| Upload fails (Storage error) | Show retry button per slot — do not fail entire form |
| Seller hasn't configured kickoff slots | Hide KickoffScheduler, show: "Your seller will reach out to schedule your kickoff call." |
| Welcome video URL is broken | Catch play error, hide video player, show nothing |
| Buyer already submitted (page reload) | Pre-populate form with existing response, show "Your onboarding is complete" banner |
| proposalId doesn't exist or is not signed+paid | Return 404 → show buyer error: "This link is not valid." |

---

## Files to Modify / Create

**Create:**
- `src/app/sign/[proposalId]/onboarding/page.tsx`
- `src/components/onboarding/HandoffPage.tsx`
- `src/components/onboarding/HandoffHero.tsx`
- `src/components/onboarding/KickoffScheduler.tsx`
- `src/components/onboarding/IntakeForm.tsx`
- `src/components/onboarding/AssetUploader.tsx`
- `src/components/onboarding/WelcomeVideo.tsx`
- `src/components/onboarding/WhatHappensNext.tsx`
- `src/components/onboarding/ReceiptLinks.tsx`
- `src/components/seller/SellerOnboardingCard.tsx`
- `src/app/api/onboarding/[proposalId]/route.ts` (GET)
- `src/app/api/onboarding/[proposalId]/kickoff/route.ts` (POST)
- `src/app/api/onboarding/[proposalId]/submit/route.ts` (POST)
- `src/app/api/onboarding/assets/upload/route.ts` (POST)
- `src/lib/ics.ts` — ICS generation utility
- `src/types/onboarding.ts`
- `supabase/migrations/[timestamp]_add_onboarding_tables.sql`

**Modify:**
- `src/app/sign/[proposalId]/page.tsx` — redirect to `/sign/[id]/onboarding` after payment success
- Pipeline proposal detail — add `SellerOnboardingCard` when stage is `onboarding`

---

## Design Specs

```
Mobile-first: base styles for 375px viewport
Max content width: 680px, centered
Outer padding: 24px

Hero:
  min-height: 200px
  checkmark circle: 80px, background #F7B844, display grid, placeItems center
  headline: 36px, font-weight 800, line-height 1.15
  Subtitle: 15px, line-height 1.6

Section cards:
  margin-bottom: 16px
  On dark bg: rgba(255,255,255,0.06) background
  Card padding: 24px
  Card section eyebrow: 11px, gold, letter-spacing 0.08em, margin-bottom 12px

Kickoff slots:
  Display: flex, flex-direction column, gap 8px
  Each slot: full-width button, text-align left
  Selected slot: gold bg, checkmark prepended

Intake form:
  Label margin-bottom: 6px
  Input margin-bottom: 14px
  Textarea: min-height 100px

Asset slot: display flex, align-center, gap 12px
  Icon: file type icon (16px, muted)
  Label: 13px, font-weight 600
  Hint: 11px, color rgba(255,255,255,0.5)
  Drop zone: right-aligned within row

Progress saving:
  Show "Saving…" indicator in top-right corner when form auto-saves (debounced 2s)
```

---

## Dependencies

- `resend` — already in project, for calendar invite emails
- Supabase Storage — use existing bucket pattern

No new packages needed. If ICS generation is complex, check for existing `ics` npm package usage in project first before implementing from scratch.

---

## Security Checklist

- [ ] `GET /api/onboarding/[proposalId]` — validate proposal has `stage = deposit_complete` or `onboarding`
- [ ] Buyer session: onboarding routes are public (no auth) but gated by valid `proposalId` — use signed token in URL if needed
- [ ] Asset uploads: validate MIME type server-side, not just extension
- [ ] File paths in Storage: `onboarding-assets/[orgId]/[proposalId]/...` — never expose raw org structure
- [ ] `answers` jsonb: sanitize all string values (strip HTML)
- [ ] ICS content: escape special characters in summary/description fields
- [ ] Max 50MB per file enforced server-side before generating presigned URL

---

## Testing Checklist

- [ ] Page renders after payment success redirect
- [ ] Buyer name pre-populated in hero
- [ ] 3 kickoff slots render as buttons
- [ ] Clicking a slot books it, confirms with gold state, sends ICS email
- [ ] Intake form renders correct fields for proposal type
- [ ] Required fields show validation error if empty on submit
- [ ] Asset uploader accepts drag-drop and click-to-browse
- [ ] Files > 50MB rejected with error message
- [ ] Unsupported file types rejected
- [ ] Upload progress indicator shows during upload
- [ ] "Submit & finish" submits form, shows success state
- [ ] "Skip for now" saves skipped state, shows receipt links
- [ ] Seller receives Resend email on handoff completion
- [ ] Seller Pipeline shows proposal in `onboarding` stage
- [ ] Seller sees onboarding checklist in proposal detail
- [ ] Page reloaded after submit shows "complete" state
- [ ] Invalid proposalId shows 404 error page
- [ ] Mobile: all sections stack, no horizontal scroll

---

## Out of Scope

- Slack / Notion asset routing
- Multi-stakeholder kickoff scheduling
- Full project workspace
- Video recording in-app (seller uploads pre-recorded video)
- Kickoff call video conferencing embed
