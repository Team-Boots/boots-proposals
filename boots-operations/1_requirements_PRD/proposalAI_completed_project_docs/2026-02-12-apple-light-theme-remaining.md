# Finish Apple-Clean Light Theme Conversion

## Context
We're completing the dark-to-light theme conversion started earlier this session. Most files are done. Three components still have dark-theme CSS classes that need converting to match the approved design spec at `docs/plans/2026-02-12-apple-light-theme-design.md`.

## Remaining Files (3 files, ~40 edits total)

### 1. `components/ProposalEditor.tsx` (~10 edits)

**Auto-save indicator (line 1075):**
- `text-white/40` -> `text-gray-400`

**Version History panel (lines 1394-1427):**
- Panel: `bg-[var(--navy)] border-l border-white/10` -> `bg-white border-l border-gray-200`
- Title: `text-white font-bold` -> `text-gray-900 font-bold`
- Close btn: `text-white/40 hover:text-white` -> `text-gray-500 hover:text-gray-900`
- Spinner: `text-white/40` -> `text-gray-400`
- Empty msg: `text-white/40` -> `text-gray-500`
- Version cards: `bg-white/5 border border-white/10` -> `bg-gray-50 border border-gray-100`
- Version text: `text-white` -> `text-gray-900`
- Auto badge: `bg-white/10 text-white/50` -> `bg-gray-100 text-gray-500`
- Date: `text-white/30` -> `text-gray-400`

**Leave alone:** Line 1351 `text-white` on teal button, line 1048 `bg-white/90` overlay.

### 2. `components/ReportEditor.tsx` (~20 edits in Sections tab, lines 882-1025)

**Protocol-driven section cards:**
- Card containers (lines 910, 955, 992): `bg-white/5 border border-white/10` -> `bg-white border border-gray-200`
- Titles (line 913): `text-white font-bold` -> `text-gray-900 font-bold`
- Generate btn (line 919): `bg-white/10 text-white/70 hover:bg-white/20` -> `bg-gray-100 text-gray-600 hover:bg-gray-200`
- Not generated (line 936): `text-white/15` -> `text-gray-400`
- Add section btns (lines 945, 1017): `border-white/10 text-white/30 hover:text-white/60 hover:border-white/20` -> `border-gray-300 text-gray-400 hover:text-gray-600 hover:border-gray-400`

**Manual section inputs (lines 958, 996):**
- `border-white/10 text-white focus:border-[var(--gold)]/50` -> `border-gray-200 text-gray-900 focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30`

**Legacy empty state (lines 982-985):**
- Icon: `text-white/20` -> `text-gray-300`
- Text: `text-white/40` -> `text-gray-500`
- Subtext: `text-white/20` -> `text-gray-400`
- Button: `bg-white/10 text-white hover:bg-white/20` -> `bg-gray-100 text-gray-900 hover:bg-gray-200`

**Legacy section extras (lines 994, 1002-1003):**
- Number: `text-white/20` -> `text-gray-400`
- Arrows: `text-white/20 hover:text-white` -> `text-gray-400 hover:text-gray-900`

**Leave alone:** Lines 670, 700, 720, 896 `text-white` on gradient buttons.

### 3. `components/ProposalWizard.tsx` (~30 edits - MISSED from original plan)

This entire component still uses the dark theme. Convert per design token map:

**Progress bar (lines 128-135):**
- Bar bg: `bg-white/10` -> `bg-gray-200`
- Step text: `text-white/30` -> `text-gray-400`

**Step 0 - Entry (lines 141-175):**
- Headings: `text-white` -> `text-gray-900`
- Subtitles: `text-white/50` -> `text-gray-500`
- Option cards: `bg-white/5 border border-white/10 hover:border-[var(--gold)]/30 hover:bg-white/[0.07]` -> `bg-white border border-gray-200 hover:border-[var(--gold)]/30 hover:bg-gray-50`
- Icon bg: `bg-white/10` -> `bg-gray-100`
- Option text: `text-white` -> `text-gray-900`
- Option desc: `text-white/40` -> `text-gray-500`

**Step 1 - Project type (lines 181-210):**
- Headings: `text-white` -> `text-gray-900`
- Subtitles: `text-white/50` -> `text-gray-500`
- Inactive buttons: `border-white/10 bg-white/5 hover:border-white/20` -> `border-gray-200 bg-white hover:border-gray-300`
- Inactive text: `text-white` -> `text-gray-900`
- Other input: `bg-white/5 border border-white/10 text-white placeholder:text-white/20 focus:border-[var(--gold)]/50` -> `bg-gray-50 border border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-[var(--gold)]`

**Step 2 - Client (lines 216-253):**
- Headings/subtitles: same as above
- Search icon: `text-white/30` -> `text-gray-400`
- Search input: same input conversion as step 1
- Dropdown: `bg-[#1a1a2e] border border-white/10` -> `bg-white border border-gray-200 shadow-lg`
- Dropdown items: `text-white hover:bg-white/10` -> `text-gray-900 hover:bg-gray-50`
- Client location: `text-white/30` -> `text-gray-400`

**Step 3 - Description (lines 259-268):**
- Headings/subtitles: same
- Textarea: same input conversion
- Char count: `text-white/20` -> `text-gray-400`

**Step 4 - Budget/Timeline (lines 274-310):**
- Headings/subtitles: same
- Labels: `text-white/60` -> `text-gray-500`
- Inactive buttons: `border-white/10 text-white/60 hover:border-white/20` -> `border-gray-200 text-gray-600 hover:border-gray-300`

**Step 5 - Review (lines 316-365):**
- Headings/subtitles: same
- Review card: `bg-white/5 border border-white/10` -> `bg-gray-50 border border-gray-100`
- Review labels: `text-white/40` -> `text-gray-500`
- Review values: `text-white` -> `text-gray-900`
- Description text: `text-white/80` -> `text-gray-700`

**Navigation (lines 373):**
- Back btn: `text-white/40 hover:text-white` -> `text-gray-400 hover:text-gray-900`

## Verified DONE (no changes needed)
- `app/globals.css` - apple-gray token added
- `app/proposals/page.tsx`, `app/contracts/page.tsx`, `app/reports/page.tsx` - list pages done
- `app/clients/page.tsx`, `app/services/page.tsx` - done
- `app/settings/layout.tsx`, `app/settings/page.tsx`, `app/settings/billing/page.tsx` - done
- `app/edit/[id]/page.tsx`, `app/contracts/[id]/page.tsx`, `app/reports/[id]/page.tsx` - done
- `app/preview/[id]/page.tsx`, `app/contract-preview/[id]/page.tsx` - done
- `app/clients/[id]/page.tsx`, `app/new/page.tsx` - done / already clean
- `components/ContractEditor.tsx` - done (only `bg-white/90` overlay remains, intentional)
- `components/EmptyState.tsx`, `components/Onboarding.tsx` - done
- `components/ListSkeleton.tsx`, `components/UsageWidget.tsx` - already light themed
- `components/ErrorBoundary.tsx`, `components/UpgradePrompt.tsx` - already light themed
- `components/PortalHeader.tsx` - stays navy by design (not in scope)
- `app/(public)/*` - public pages not in scope

## Execution Plan

### Step 1: Apply edits (3 parallel subagents)
- Agent A: ProposalEditor.tsx (~10 edits)
- Agent B: ReportEditor.tsx (~20 edits)
- Agent C: ProposalWizard.tsx (~30 edits)
Each agent makes CSS class substitutions and grep-verifies zero remaining dark patterns.

### Step 2: Full codebase grep verification
```bash
# Should return ZERO matches across all portal components (excluding PortalHeader)
grep -rn 'bg-\[var(--navy)\]\|bg-white/5\|border-white/10' \
  components/ProposalEditor.tsx components/ReportEditor.tsx components/ProposalWizard.tsx
```
Expected: No output. `text-white` (without slash) OK on gradient/teal buttons only.

### Step 3: Git commit
```bash
git add components/ProposalEditor.tsx components/ReportEditor.tsx components/ProposalWizard.tsx
git commit -m "Complete Apple-clean light theme for remaining editors and wizard"
```

### Step 4: Visual smoke test
Run `npm run dev` and check these pages:
- `/new` - ProposalWizard (all 5 steps)
- Create a proposal to see ProposalEditor (click Version History)
- Reports page -> create report -> Sections tab
- Confirm no dark-on-dark or invisible text anywhere
