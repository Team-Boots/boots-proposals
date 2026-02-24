# Apple-Clean Light Theme Redesign

**Date**: 2026-02-12
**Status**: Approved
**Goal**: Convert all authenticated portal pages from dark navy theme to Apple-caliber light theme matching the login screen's clean aesthetic.

## Design Principles

- White backgrounds, high-contrast black text (no washed-out grays for readable content)
- "Something Apple would release" -- precision whitespace, crisp typography, subtle shadows
- Gold/amber brand accents preserved for CTAs and active states
- Navy header stays as premium accent strip (user choice)

## Design Tokens

| Token | Current (Dark) | New (Apple Light) |
|-------|---------------|-------------------|
| Page bg | `bg-[var(--navy)]` | `bg-[#f5f5f7]` |
| Card bg | `bg-white/5` | `bg-white` |
| Card border | `border-white/10` | `border border-gray-100 shadow-sm` |
| Card hover | `hover:border-[var(--gold)]/30` | `hover:shadow-md hover:border-gray-200` |
| Primary text | `text-white` | `text-gray-900` |
| Secondary text | `text-white/40` | `text-gray-500` (timestamps/metadata only) |
| Input bg | `bg-white/5` | `bg-gray-50` |
| Input border | `border-white/10` | `border-gray-200` |
| Input text | `text-white` | `text-gray-900` |
| Input placeholder | `text-white/20` | `text-gray-400` |
| Input focus | `focus:border-[var(--gold)]/50` | `focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30` |
| Primary button | `bg-[var(--gold)] text-[var(--navy)]` | Same |
| Secondary button | `bg-white/10 text-white` | `bg-gray-100 text-gray-900 hover:bg-gray-200` |
| Labels | `text-white/50 uppercase tracking-wider` | `text-gray-900 font-medium` (sentence-case) |
| Dividers | `border-white/10` | `border-gray-100` |
| Loading overlay | `bg-[var(--navy)]/95` | `bg-white/90 backdrop-blur-xl` |
| Status: draft | `bg-gray-500/20 text-gray-400` | `bg-gray-100 text-gray-600` |
| Status: published | `bg-emerald-500/20 text-emerald-400` | `bg-emerald-50 text-emerald-700` |
| Status: archived | `bg-gray-600/20 text-gray-500` | `bg-gray-100 text-gray-500` |
| Status: active | `bg-[var(--gold)]/20 text-[var(--gold)]` | `bg-amber-50 text-amber-700` |
| Status: sent | `bg-blue-500/20 text-blue-400` | `bg-blue-50 text-blue-700` |
| Status: signed | `bg-emerald-500/20 text-emerald-400` | `bg-emerald-50 text-emerald-700` |
| Action buttons | `text-white/60 bg-white/5` | `text-gray-600 bg-gray-100 hover:bg-gray-200` |

## Component Specs

### PortalHeader (NO CHANGES)
- Stays navy -- premium accent strip
- Active/inactive tab styling unchanged
- Dropdown already has white bg

### List Pages (Proposals, Contracts, Clients, Reports, Services)
- Page wrapper: `min-h-screen bg-[#f5f5f7]`
- Page titles: `text-gray-900 font-bold`
- Search input: `bg-white border-gray-200 text-gray-900 placeholder:text-gray-400`
- Select dropdowns: `bg-white border-gray-200 text-gray-900`
- Cards: `bg-white border border-gray-100 shadow-sm rounded-xl p-6`
- Card hover: `hover:shadow-md hover:border-gray-200`
- Card titles: `text-gray-900 font-bold`
- Card body text: `text-gray-900`
- Card metadata (dates, counts): `text-gray-500`
- Card action buttons: `bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900`
- Delete button: `text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100`
- Empty states: icon `text-gray-300`, text `text-gray-900`
- Loading text: `text-gray-500`

### ProposalEditor + ContractEditor
**Hero state:**
- Background: `bg-[#f5f5f7]`
- Title: `text-gray-900 font-bold`
- Subtitle: `text-gray-900`
- Drop zone: `border-gray-300 hover:border-gray-400 bg-white` on hover
- Option cards: `bg-white border-gray-200 hover:border-[var(--gold)]`

**Editor state:**
- Sidebar: `bg-white border-r border-gray-200`
- Section tabs active: `bg-[var(--gold)] text-[var(--navy)] font-bold`
- Section tabs inactive: `text-gray-700 hover:bg-gray-100`
- AI tools toggle: `bg-gray-50 hover:bg-gray-100 text-gray-700`
- Form inputs: `bg-gray-50 border-gray-200 text-gray-900`
- Labels: `text-gray-900 font-medium text-sm` (sentence-case, not uppercase)
- Sub-cards: `bg-gray-50 border-gray-100 rounded-lg`

**Editor header:**
- `bg-white border-b border-gray-200`
- Back arrow: `text-gray-400 hover:text-gray-900`
- Title: `text-gray-900 font-bold`

**Loading overlay:**
- `bg-white/90 backdrop-blur-xl`
- Spinner ring: `border-gray-200 border-t-[var(--gold)]`
- Step text: `text-gray-900`
- Duration text: `text-gray-500`
- Progress dots: active `bg-[var(--gold)]`, inactive `bg-gray-200`

**Preview bar:**
- `bg-white border-b border-gray-200`
- Buttons same as editor header

### Settings Layout
- Background: `bg-[#f5f5f7]`
- Title: `text-gray-900`
- Sidebar nav: `text-gray-700`, active `bg-[var(--gold)]/10 text-[var(--gold)]`
- Back arrow: `text-gray-400 hover:text-gray-900`
- Cards: `bg-white border border-gray-100 shadow-sm rounded-xl p-6` (remove navy border)

### EmptyState Component
- Text: `text-gray-900`
- CTA button: `bg-[var(--gold)] text-[var(--navy)]`

## Files to Modify

1. `globals.css` - add `--apple-gray: #f5f5f7`
2. `app/proposals/page.tsx`
3. `app/contracts/page.tsx`
4. `app/clients/page.tsx`
5. `app/reports/page.tsx`
6. `app/services/page.tsx`
7. `app/settings/layout.tsx`
8. `app/settings/page.tsx`
9. `app/settings/billing/page.tsx`
10. `app/new/page.tsx`
11. `components/ProposalEditor.tsx`
12. `components/ContractEditor.tsx`
13. `components/EmptyState.tsx`
14. `app/edit/[id]/page.tsx` (check for dark bg)
15. `app/contracts/[id]/page.tsx` (check for dark bg)
16. `app/reports/[id]/page.tsx` (check for dark bg)
17. `components/ReportEditor.tsx` (check for dark bg)
18. `components/UsageWidget.tsx` (check for dark bg)
19. `components/ListSkeleton.tsx` (check for dark bg)
20. `components/UpgradePrompt.tsx` (check for dark bg)

## What Does NOT Change

- PortalHeader (stays navy)
- Public pages (already light)
- ProposalRenderer / ContractRenderer / ReportRenderer (client-facing render output)
- Brand colors (gold, navy) -- just used differently
- Functional behavior -- zero logic changes
