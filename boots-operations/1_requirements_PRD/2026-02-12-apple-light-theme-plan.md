# Apple-Clean Light Theme Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Convert all authenticated portal pages from dark navy theme to Apple-caliber light theme -- white backgrounds, high-contrast black text, subtle shadows, gold accents.

**Architecture:** Pure CSS/class change -- no logic, API, or database changes. Every file gets the same token substitutions from the design doc (`docs/plans/2026-02-12-apple-light-theme-design.md`). Navy PortalHeader stays unchanged.

**Tech Stack:** Next.js, Tailwind CSS v4, React components with inline Tailwind classes.

---

### Task 1: Add CSS Token

**Files:**
- Modify: `globals.css`

**Step 1: Add the apple-gray CSS variable**

In `globals.css`, add `--apple-gray: #f5f5f7;` to the `:root` block:

```css
:root {
  --navy: #0D1521;
  --gold: #F7B844;
  --gold-dark: #D49A2A;
  --teal: #4ECDC4;
  --coral: #FF6B6B;
  --apple-gray: #f5f5f7;
}
```

And add it to the `@theme inline` block:

```css
@theme inline {
  --color-navy: var(--navy);
  --color-gold: var(--gold);
  --color-gold-dark: var(--gold-dark);
  --color-teal: var(--teal);
  --color-coral: var(--coral);
  --color-apple-gray: var(--apple-gray);
}
```

**Step 2: Commit**

```bash
git add globals.css
git commit -m "feat: add apple-gray CSS token for light theme"
```

---

### Task 2: Convert List Pages (Proposals, Contracts, Reports)

These three pages share an identical dark-theme pattern. Apply the same token substitutions to each.

**Files:**
- Modify: `app/proposals/page.tsx`
- Modify: `app/contracts/page.tsx`
- Modify: `app/reports/page.tsx`

**Substitution map (apply to ALL three files):**

| Find | Replace |
|------|---------|
| `min-h-screen bg-[var(--navy)]` | `min-h-screen bg-[var(--apple-gray)]` |
| `text-white/40 text-center py-20` (loading) | `text-gray-500 text-center py-20` |
| `text-white/20 mb-4` (empty icon) | `text-gray-300 mb-4` |
| `text-white/40 mb-4` (empty text) | `text-gray-900 mb-4` |
| `text-white/20 mb-4` (no-match icon) | `text-gray-300 mb-4` |
| `text-white/40` (no-match text) | `text-gray-900` |
| `text-white text-xl font-bold` or `text-white font-bold text-xl` | `text-gray-900 text-xl font-bold` |

**Search/filter bar inputs:**
| Find | Replace |
|------|---------|
| `bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-[var(--gold)]/50` | `bg-white border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30` |
| `text-xs text-white/30` (count) | `text-xs text-gray-500` |
| Search icon `text-white/30` | `text-gray-400` |

**Status badge colors (proposals + reports):**
```
draft: 'bg-gray-100 text-gray-600',
published: 'bg-emerald-50 text-emerald-700',
archived: 'bg-gray-100 text-gray-500',
```

**Status badge colors (contracts):**
```
draft: 'bg-gray-100 text-gray-600',
sent: 'bg-blue-50 text-blue-700',
signed: 'bg-emerald-50 text-emerald-700',
active: 'bg-amber-50 text-amber-700',
completed: 'bg-teal-50 text-teal-700',
cancelled: 'bg-red-50 text-red-600',
```

**Cards:**
| Find | Replace |
|------|---------|
| `bg-white/5 border border-white/10 rounded-xl p-6 hover:border-[var(--gold)]/30 transition-colors` | `bg-white border border-gray-100 shadow-sm rounded-xl p-6 hover:shadow-md hover:border-gray-200 transition-all` |
| `text-white font-bold text-lg` (card title) | `text-gray-900 font-bold text-lg` |
| `text-white/40 text-sm` (card subtitle) | `text-gray-900 text-sm` |
| `text-white/30 text-sm` (card description) | `text-gray-500 text-sm` |
| `text-xs text-white/30` (card date) | `text-xs text-gray-500` |
| `text-xs text-white/50 font-semibold` (contract value) | `text-xs text-gray-900 font-semibold` |
| `border-t border-white/5` (card action divider) | `border-t border-gray-100` |

**Card action buttons:**
| Find | Replace |
|------|---------|
| `text-[11px] text-white/60 hover:text-white bg-white/5` | `text-[11px] text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200` |
| `text-[11px] text-red-400/40 hover:text-red-400 bg-white/5` (delete) | `text-[11px] text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100` |
| `text-[11px] text-[var(--gold)]/60 hover:text-[var(--gold)] bg-[var(--gold)]/5` (convert) | `text-[11px] text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100` |
| `text-[11px] text-emerald-400/60 hover:text-emerald-400 bg-emerald-500/5` (view) | `text-[11px] text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100` |
| Share button copied state: `text-emerald-400 bg-emerald-500/10` | `text-emerald-700 bg-emerald-50` |
| Share button default: `text-blue-400/60 hover:text-blue-400 bg-blue-500/5` | `text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100` |

**Proposals-specific:** View count badge `text-[10px] text-blue-400/70 bg-blue-500/10` -> `text-[10px] text-blue-600 bg-blue-50`

**Step: Commit**

```bash
git add app/proposals/page.tsx app/contracts/page.tsx app/reports/page.tsx
git commit -m "feat: convert proposals, contracts, reports list pages to light theme"
```

---

### Task 3: Convert Clients Page + Services Page

**Files:**
- Modify: `app/clients/page.tsx`
- Modify: `app/services/page.tsx`

**Clients page** -- same card pattern as Task 2, plus:

| Find | Replace |
|------|---------|
| `min-h-screen bg-[var(--navy)]` | `min-h-screen bg-[var(--apple-gray)]` |
| `text-white font-bold text-xl` | `text-gray-900 font-bold text-xl` |
| `text-white/40 text-center py-20` | `text-gray-500 text-center py-20` |
| `text-white/20 mb-4` (empty icon) | `text-gray-300 mb-4` |
| `text-white/40 mb-4` | `text-gray-900 mb-4` |
| Card: `bg-white/5 border border-white/10 rounded-xl p-6 hover:border-[var(--gold)]/30 transition-colors cursor-pointer` | `bg-white border border-gray-100 shadow-sm rounded-xl p-6 hover:shadow-md hover:border-gray-200 transition-all cursor-pointer` |
| `text-white font-bold text-lg` | `text-gray-900 font-bold text-lg` |
| `text-white/40 text-sm` | `text-gray-900 text-sm` |
| `text-white/30 text-xs` | `text-gray-500 text-xs` |

Client status badge colors:
```
active: 'bg-emerald-50 text-emerald-700',
lead: 'bg-amber-50 text-amber-700',
archived: 'bg-gray-100 text-gray-500',
```

**Services page** -- different layout (list, not cards):

| Find | Replace |
|------|---------|
| `min-h-screen bg-[var(--navy)]` | `min-h-screen bg-[var(--apple-gray)]` |
| `text-white font-bold text-xl` | `text-gray-900 font-bold text-xl` |
| `text-white/40 text-sm` | `text-gray-500 text-sm` |
| `text-white/40 text-center py-20` | `text-gray-500 text-center py-20` |

**inputClass** in services:
```
Old: 'w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder:text-white/20 focus:outline-none focus:border-[var(--gold)]/50'
New: 'w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30'
```

**Service list items:**
| Find | Replace |
|------|---------|
| `bg-white/5 border border-white/10 rounded-xl p-5 flex items-center` ... `hover:border-white/20` | `bg-white border border-gray-100 shadow-sm rounded-xl p-5 flex items-center` ... `hover:shadow-md hover:border-gray-200` |
| `text-white font-semibold` | `text-gray-900 font-semibold` |
| `text-white/40 text-sm` | `text-gray-500 text-sm` |
| `text-white/15` (grip icon) | `text-gray-300` |
| `text-white/30 hover:text-white` (edit) | `text-gray-400 hover:text-gray-900` |
| `text-red-400/30 hover:text-red-400` (delete) | `text-red-400 hover:text-red-600` |
| Active button: `text-emerald-400/60 hover:text-emerald-400 bg-emerald-500/5` | `text-emerald-600 hover:text-emerald-700 bg-emerald-50` |
| Enable button: `text-white/30 hover:text-white bg-white/5` | `text-gray-500 hover:text-gray-900 bg-gray-100` |

**Service edit/new forms:**
| Find | Replace |
|------|---------|
| `bg-white/5 border border-[var(--gold)]/30 rounded-xl` | `bg-white border border-gray-200 shadow-sm rounded-xl` |
| `text-xs font-semibold text-[var(--gold)] uppercase tracking-wider` (label) | `text-sm font-medium text-gray-900` |
| `text-xs text-white/40` (color label) | `text-xs text-gray-500` |
| Color option unselected: `border-white/10 text-white/30 hover:text-white/60` | `border-gray-200 text-gray-400 hover:text-gray-600` |
| Cancel button: `text-white/40 hover:text-white` | `text-gray-500 hover:text-gray-900` |

**Step: Commit**

```bash
git add app/clients/page.tsx app/services/page.tsx
git commit -m "feat: convert clients and services pages to light theme"
```

---

### Task 4: Convert Settings Layout + Pages

**Files:**
- Modify: `app/settings/layout.tsx`
- Modify: `app/settings/page.tsx`
- Modify: `app/settings/billing/page.tsx`

**Settings layout:**
| Find | Replace |
|------|---------|
| `min-h-screen bg-[var(--navy)]` | `min-h-screen bg-[var(--apple-gray)]` |
| `text-white/40 hover:text-white transition-colors` (back arrow) | `text-gray-400 hover:text-gray-900 transition-colors` |
| `text-xl font-bold text-white` | `text-xl font-bold text-gray-900` |
| Nav inactive: `text-white/50 hover:text-white hover:bg-white/5` | `text-gray-700 hover:text-gray-900 hover:bg-gray-100` |

**Settings page (general):**

Replace `sectionClass`:
```
Old: 'bg-white border-2 border-[var(--navy)] rounded-xl p-6'
New: 'bg-white border border-gray-100 shadow-sm rounded-xl p-6'
```

Replace `labelClass`:
```
Old: 'block text-xs font-semibold text-gray-900 uppercase tracking-wider mb-1.5'
New: 'block text-sm font-medium text-gray-900 mb-1.5'
```

Loading state: `text-white/50 text-center py-20` -> `text-gray-500 text-center py-20`

Section heading `text-[var(--navy)]` -> `text-gray-900` (all 3 sections: Profile, Organization, Change Password)

**Billing page:**

Same `sectionClass` change as above:
```
Old: 'bg-white border-2 border-[var(--navy)] rounded-xl p-6'
New: 'bg-white border border-gray-100 shadow-sm rounded-xl p-6'
```

Loading state: `text-white/50 text-center py-20` -> `text-gray-500 text-center py-20`

Section headings: `text-[var(--navy)]` -> `text-gray-900`

**Step: Commit**

```bash
git add app/settings/layout.tsx app/settings/page.tsx app/settings/billing/page.tsx
git commit -m "feat: convert settings pages to light theme"
```

---

### Task 5: Convert ProposalEditor

This is the largest file (~1280 lines). Focus on class substitutions only.

**Files:**
- Modify: `components/ProposalEditor.tsx`

**Shared utility classes (defined as constants in the component):**

```
Old inputClass: 'w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder:text-white/20 focus:outline-none focus:border-[var(--gold)]/50'
New inputClass: 'w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30'
```

```
Old labelClass: 'block text-xs font-semibold text-white/50 uppercase tracking-wider mb-1'
New labelClass: 'block text-sm font-medium text-gray-900 mb-1'
```

**Image preview border:** `border-white/10` -> `border-gray-200`

**Main wrapper:** `min-h-screen bg-[var(--navy)]` -> `min-h-screen bg-[var(--apple-gray)]`

**Loading overlay:**
| Find | Replace |
|------|---------|
| `bg-[var(--navy)]/95 backdrop-blur-sm` | `bg-white/90 backdrop-blur-xl` |
| `border-white/10 border-t-[var(--gold)]` (spinner ring) | `border-gray-200 border-t-[var(--gold)]` |
| `text-white text-xl font-bold` (step text) | `text-gray-900 text-xl font-bold` |
| `text-white/40 text-sm` (duration) | `text-gray-500 text-sm` |
| Progress dots inactive: `bg-white/20` | `bg-gray-200` |

**Editor header:**
| Find | Replace |
|------|---------|
| `border-b border-white/10 px-6 py-3` | `bg-white border-b border-gray-200 px-6 py-3` |
| `text-white/40 hover:text-white` (back arrow) | `text-gray-400 hover:text-gray-900` |
| `text-white font-bold` (title) | `text-gray-900 font-bold` |
| Preview button: `bg-white/10 text-white` ... `hover:bg-white/20` | `bg-gray-100 text-gray-900` ... `hover:bg-gray-200` |
| Save button: same pattern | same replacement |
| Template button: same pattern | same replacement |

**Hero state:**
| Find | Replace |
|------|---------|
| `bg-[var(--gold)]/10` (icon box) | `bg-[var(--gold)]/10` (keep) |
| `text-white text-3xl font-bold` | `text-gray-900 text-3xl font-bold` |
| `text-white/50 text-lg` | `text-gray-900 text-lg` |
| Drop zone border: `border-white/20 hover:border-white/40 hover:bg-white/[0.02]` | `border-gray-300 hover:border-gray-400 hover:bg-white` |
| Drop zone drag active: `border-[var(--gold)] bg-[var(--gold)]/5` (keep) |
| Drop zone icon: `text-white/30` | `text-gray-400` |
| Drop zone text: `text-white/70` | `text-gray-900` |
| `text-white/30 text-sm` ("or click to browse") | `text-gray-500 text-sm` |
| `text-white/20 text-xs` (file size) | `text-gray-400 text-xs` |
| Divider: `border-white/10` | `border-gray-200` |
| Divider text: `text-white/30` | `text-gray-500` |
| Option cards inactive: `border-[var(--gold)]/20 bg-white/5 text-[var(--gold)]` ... | `border-gray-200 bg-white text-[var(--gold)]` ... `hover:bg-gray-50 hover:border-[var(--gold)]` |
| Option cards active: `border-[var(--gold)]/50 bg-[var(--gold)]/10` (keep as-is) |
| Textarea (hero notes): `bg-white/5 border border-white/10 rounded-xl text-white` ... `placeholder:text-white/20 focus:...focus:border-[var(--gold)]/50` | `bg-white border border-gray-200 rounded-xl text-gray-900` ... `placeholder:text-gray-400 focus:...focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30` |

**Editor sidebar:**
| Find | Replace |
|------|---------|
| `w-80 border-r border-white/10 p-4` | `w-80 bg-white border-r border-gray-200 p-4` |
| AI tools toggle: `bg-white/5 hover:bg-white/10` ... `text-white/60 hover:text-white` | `bg-gray-50 hover:bg-gray-100` ... `text-gray-700 hover:text-gray-900` |
| AI tools border: `border-b border-white/10` | `border-b border-gray-100` |
| Upload label: `bg-white/10 text-white` | `bg-gray-100 text-gray-900` |
| Upload hint: `text-[10px] text-white/30` | `text-[10px] text-gray-500` |
| Section tabs active: stays `bg-[var(--gold)] text-[var(--navy)] font-bold` |
| Section tabs inactive: `text-white/50 hover:text-white hover:bg-white/5` | `text-gray-700 hover:text-gray-900 hover:bg-gray-100` |

**Form sub-cards** (Summary cards, feature cards, pricing rows, etc.):
| Find | Replace |
|------|---------|
| `bg-white/5 p-3 rounded-lg` | `bg-gray-50 border border-gray-100 p-3 rounded-lg` |
| Remove button: `text-red-400/50 hover:text-red-400` | `text-red-400 hover:text-red-600` |
| Add links: `text-xs text-[var(--gold)] hover:underline` (keep as-is) |

**Preview bar (inside showPreview):**
| Find | Replace |
|------|---------|
| `bg-[var(--navy)] border-b border-white/10` | `bg-white border-b border-gray-200` |
| `text-white/60 hover:text-white` | `text-gray-500 hover:text-gray-900` |
| `bg-white/10 text-white` ... `hover:bg-white/20` | `bg-gray-100 text-gray-900` ... `hover:bg-gray-200` |

**New client inline form:**
| Find | Replace |
|------|---------|
| `bg-white/5 border border-[var(--gold)]/20` | `bg-gray-50 border border-gray-200` |
| Cancel: `bg-white/10 text-white/60` ... `hover:bg-white/20` | `bg-gray-100 text-gray-600` ... `hover:bg-gray-200` |

**Step: Commit**

```bash
git add components/ProposalEditor.tsx
git commit -m "feat: convert ProposalEditor to light theme"
```

---

### Task 6: Convert ContractEditor

**Files:**
- Modify: `components/ContractEditor.tsx`

Apply the same patterns as Task 5. The ContractEditor has:
- Same `inputClass`, `labelClass`, `textareaClass` constants -> same replacements
- Same loading overlay pattern
- Same editor header pattern
- Same sidebar pattern
- Same hero pattern (though contract hero is simpler)
- Same preview bar pattern
- Main wrapper: `min-h-screen bg-[var(--navy)]` -> `min-h-screen bg-[var(--apple-gray)]`
- Fixed preview bar: `bg-[var(--navy)] border-b border-white/10` -> `bg-white border-b border-gray-200`
- Loading overlay: `bg-[var(--navy)]/95` -> `bg-white/90 backdrop-blur-xl`

**Step: Commit**

```bash
git add components/ContractEditor.tsx
git commit -m "feat: convert ContractEditor to light theme"
```

---

### Task 7: Convert ReportEditor

**Files:**
- Modify: `components/ReportEditor.tsx`

Same pattern substitutions as Tasks 5-6. The ReportEditor follows the same inputClass/labelClass/textareaClass pattern.

**Step: Commit**

```bash
git add components/ReportEditor.tsx
git commit -m "feat: convert ReportEditor to light theme"
```

---

### Task 8: Convert Editor Wrapper Pages + Preview Pages

**Files:**
- Modify: `app/edit/[id]/page.tsx`
- Modify: `app/contracts/[id]/page.tsx`
- Modify: `app/reports/[id]/page.tsx`
- Modify: `app/preview/[id]/page.tsx`
- Modify: `app/contract-preview/[id]/page.tsx`

**Editor wrappers** (edit/[id], contracts/[id], reports/[id]) -- loading/error states:
| Find | Replace |
|------|---------|
| `min-h-screen bg-[var(--navy)] flex items-center justify-center` | `min-h-screen bg-[var(--apple-gray)] flex items-center justify-center` |
| `text-white/40` (loading/error text) | `text-gray-500` |

**Preview pages** (preview/[id], contract-preview/[id]) -- fixed top bar:
| Find | Replace |
|------|---------|
| `bg-[var(--navy)] border-b border-white/10 px-6 py-3` | `bg-white border-b border-gray-200 px-6 py-3` |
| `text-white/60 hover:text-white` | `text-gray-500 hover:text-gray-900` |
| `text-white/30 text-sm` | `text-gray-500 text-sm` |

**Step: Commit**

```bash
git add app/edit/[id]/page.tsx app/contracts/[id]/page.tsx app/reports/[id]/page.tsx app/preview/[id]/page.tsx app/contract-preview/[id]/page.tsx
git commit -m "feat: convert editor wrappers and preview pages to light theme"
```

---

### Task 9: Convert Client Detail + Onboarding

**Files:**
- Modify: `app/clients/[id]/page.tsx`
- Modify: `components/Onboarding.tsx`

**Client detail page:**

Main wrapper: `min-h-screen bg-[var(--navy)]` -> `min-h-screen bg-[var(--apple-gray)]`

Loading: `min-h-screen bg-[var(--navy)]` -> `min-h-screen bg-[var(--apple-gray)]`, `text-white/40` -> `text-gray-500`

Header:
| Find | Replace |
|------|---------|
| `border-b border-white/10 px-6 py-3` | `bg-white border-b border-gray-200 px-6 py-3` |
| `text-white/40 hover:text-white` | `text-gray-400 hover:text-gray-900` |
| `text-white font-bold` | `text-gray-900 font-bold` |
| `text-red-400/60 hover:text-red-400` | `text-red-400 hover:text-red-600` |

inputClass:
```
Old: 'w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder:text-white/20 focus:outline-none focus:border-[var(--gold)]/50'
New: 'w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30'
```

labelClass:
```
Old: 'block text-xs font-semibold text-white/50 uppercase tracking-wider mb-1'
New: 'block text-sm font-medium text-gray-900 mb-1'
```

Status badge colors:
```
draft: 'bg-gray-100 text-gray-600',
published: 'bg-emerald-50 text-emerald-700',
archived: 'bg-gray-100 text-gray-500',
sent: 'bg-blue-50 text-blue-700',
signed: 'bg-emerald-50 text-emerald-700',
active: 'bg-amber-50 text-amber-700',
completed: 'bg-teal-50 text-teal-700',
cancelled: 'bg-red-50 text-red-600',
```

Activity section:
| Find | Replace |
|------|---------|
| `border-t border-white/10` | `border-t border-gray-200` |
| `text-white font-bold text-lg` | `text-gray-900 font-bold text-lg` |
| `text-white/30 text-sm` (no activity) | `text-gray-500 text-sm` |
| Activity item: `bg-white/5 border border-white/10 rounded-lg` | `bg-white border border-gray-100 shadow-sm rounded-lg` |
| `text-white text-sm font-medium` | `text-gray-900 text-sm font-medium` |
| `text-[10px] text-white/30 uppercase` | `text-[10px] text-gray-500 uppercase` |
| `text-[10px] text-white/20` (date) | `text-[10px] text-gray-400` |
| `text-white/30 hover:text-white` (action buttons) | `text-gray-400 hover:text-gray-900` |
| `text-emerald-400/40 hover:text-emerald-400` | `text-emerald-500 hover:text-emerald-700` |

**Onboarding component:**

| Find | Replace |
|------|---------|
| `min-h-screen flex items-center justify-center bg-[var(--navy)]` | `min-h-screen flex items-center justify-center bg-[var(--apple-gray)]` |
| `bg-white/5 border border-white/10 rounded-xl p-8` (card) | `bg-white border border-gray-100 shadow-sm rounded-xl p-8` |
| Progress inactive: `bg-white/10` | `bg-gray-200` |
| `text-2xl font-bold text-white` | `text-2xl font-bold text-gray-900` |
| `text-xl font-bold text-white` | `text-xl font-bold text-gray-900` |
| `text-white/50` | `text-gray-500` |
| Skip: `text-white/40 hover:text-white` | `text-gray-500 hover:text-gray-900` |
| Input: `bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/20` ... `focus:border-[var(--gold)]/50` | `bg-gray-50 border border-gray-200 rounded-lg text-gray-900 placeholder:text-gray-400` ... `focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30` |
| Action cards: `border border-white/10 rounded-lg hover:border-[var(--gold)]/30 hover:bg-white/5` | `border border-gray-200 rounded-lg hover:border-[var(--gold)] hover:bg-gray-50` |
| Card text: `font-medium text-white` | `font-medium text-gray-900` |
| Card description: `text-sm text-white/40` | `text-sm text-gray-500` |

**Step: Commit**

```bash
git add app/clients/[id]/page.tsx components/Onboarding.tsx
git commit -m "feat: convert client detail and onboarding to light theme"
```

---

### Task 10: Convert EmptyState Component

**Files:**
- Modify: `components/EmptyState.tsx`

Replace the CTA button styling:
```
Old: 'inline-block px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition'
New: 'inline-block px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors'
```

Replace empty message text:
```
Old: 'text-gray-500 mb-4'
New: 'text-gray-900 mb-4'
```

**Step: Commit**

```bash
git add components/EmptyState.tsx
git commit -m "feat: update EmptyState to match light theme branding"
```

---

### Task 11: Visual Smoke Test

**Step 1: Run dev server**

```bash
npm run dev
```

**Step 2: Check every page visually**

Open browser and verify each route:
- `/proposals` - light bg, white cards, readable text
- `/contracts` - same pattern
- `/clients` - same
- `/reports` - same
- `/services` - light list items
- `/settings` - white cards, no navy borders
- `/settings/billing` - same
- `/new` - light hero, drop zone visible
- `/edit/<id>` - light sidebar, light editor
- `/contracts/<id>` - light editor
- `/preview/<id>` - light preview bar

**Step 3: Verify PortalHeader still navy** -- should be unchanged.

**Step 4: Verify select dropdowns are readable** -- `<option>` elements inside `<select>` render in the OS native style. Make sure text-gray-900 shows properly.

**Step 5: Commit if any fixes needed**

```bash
git add -A
git commit -m "fix: visual polish after light theme conversion"
```

---

### Summary

| Task | Files | Scope |
|------|-------|-------|
| 1 | globals.css | CSS token |
| 2 | proposals, contracts, reports pages | 3 list pages |
| 3 | clients, services pages | 2 list pages |
| 4 | settings layout + pages | 3 files |
| 5 | ProposalEditor | 1 large component |
| 6 | ContractEditor | 1 large component |
| 7 | ReportEditor | 1 large component |
| 8 | editor wrappers + preview pages | 5 small files |
| 9 | client detail + onboarding | 2 files |
| 10 | EmptyState | 1 small component |
| 11 | Visual smoke test | Manual verification |

**Total: ~20 files, 0 logic changes, 0 API changes, 0 database changes.**

Tasks 2-10 are independent and can be parallelized. Task 1 must come first. Task 11 must come last.
