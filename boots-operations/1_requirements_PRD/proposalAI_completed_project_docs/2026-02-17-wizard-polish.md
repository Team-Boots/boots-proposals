# Wizard Polish Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make the wizard truly conversational — editable steps, start over, paw print avatar, colored industry cards.

**Architecture:** All changes are in 2 files: `lib/wizard-config.ts` (add color field) and `components/ProposalCreationWizard.tsx` (avatar swap, start over, edit logic, colored cards). No new dependencies.

**Tech Stack:** React, Next.js Image, Tailwind CSS, Lucide icons

---

### Task 1: Add color field to wizard-config.ts

**Files:**
- Modify: `lib/wizard-config.ts:5-9` (IndustryOption interface)
- Modify: `lib/wizard-config.ts:21-34` (INDUSTRIES array)

**Step 1: Add `color` to IndustryOption interface**

```ts
export interface IndustryOption {
  id: string;
  label: string;
  icon: string; // Lucide icon name
  color: string; // Hex color for card accent
}
```

**Step 2: Add colors to each industry entry**

```ts
export const INDUSTRIES: IndustryOption[] = [
  { id: 'technology', label: 'Technology', icon: 'Monitor', color: '#3B82F6' },
  { id: 'healthcare', label: 'Healthcare', icon: 'Heart', color: '#EC4899' },
  { id: 'marketing', label: 'Marketing', icon: 'Megaphone', color: '#F59E0B' },
  { id: 'construction', label: 'Construction', icon: 'HardHat', color: '#F97316' },
  { id: 'education', label: 'Education', icon: 'GraduationCap', color: '#8B5CF6' },
  { id: 'retail', label: 'Retail / E-com', icon: 'ShoppingBag', color: '#10B981' },
  { id: 'legal', label: 'Legal', icon: 'Scale', color: '#6366F1' },
  { id: 'finance', label: 'Finance', icon: 'TrendingUp', color: '#14B8A6' },
  { id: 'food', label: 'Food & Bev', icon: 'UtensilsCrossed', color: '#EF4444' },
  { id: 'real_estate', label: 'Real Estate', icon: 'Home', color: '#06B6D4' },
  { id: 'creative', label: 'Creative', icon: 'Palette', color: '#D946EF' },
  { id: 'other', label: 'Other', icon: 'MoreHorizontal', color: '#6B7280' },
];
```

**Step 3: Verify build**

Run: `npx tsc --noEmit`
Expected: No new errors

**Step 4: Commit**

```bash
git add lib/wizard-config.ts
git commit -m "feat: add color field to industry config"
```

---

### Task 2: Update ProposalCreationWizard — avatars, start over, edit, colors

**Files:**
- Modify: `components/ProposalCreationWizard.tsx`

This is the main task. All changes are in one file.

**Step 1: Add paw print avatar constant (line 55)**

Replace:
```ts
const BOOTS_AVATAR = 'https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/builder3.jpg';
```

With:
```ts
const BOOTS_CHAT_AVATAR = 'https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/compressedfootprint.jpeg';
```

Then replace ALL references to `BOOTS_AVATAR` inside ProposalCreationWizard.tsx with `BOOTS_CHAT_AVATAR`. There are 4 occurrences:
- Line 60: TypingIndicator `<Image src={BOOTS_AVATAR}`
- Line 88: BootsMessage `<Image src={BOOTS_AVATAR}`
- Line 204: Chat header `<Image src={BOOTS_AVATAR}`

Note: The loading screen avatar in ProposalEditor.tsx uses a hardcoded URL to builder3.jpg — leave that alone.

**Step 2: Add handleStartOver function (after handleEditDetails, ~line 174)**

Replace the existing `handleEditDetails` function:
```ts
function handleEditDetails() {
  if (scrollRef.current) scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
}
```

With two functions:
```ts
function handleStartOver() {
  setCurrentStep(1);
  setCompletedSteps(new Set());
  setWizardData({
    path: 'chat',
    industry: null,
    industryOther: '',
    projectType: null,
    projectTypeOther: '',
    budgetRange: null,
    timeline: null,
    description: '',
  });
  if (scrollRef.current) scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
}

function handleEditFromSummary() {
  // Go back to industry step, keep selections pre-filled
  setCurrentStep(2);
  setCompletedSteps(new Set([1])); // Only keep step 1 (path choice) as completed
  if (scrollRef.current) scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
}
```

**Step 3: Add "Start Over" to chat header (line 203-209)**

Replace:
```tsx
<div className="bg-gray-50 px-5 py-3.5 border-b border-gray-100 flex items-center gap-3 flex-shrink-0">
  <Image src={BOOTS_AVATAR} alt="Boots" width={32} height={32} className="rounded-full" />
  <div>
    <span className="font-bold text-gray-900 text-sm">Boots AI</span>
    <span className="text-xs text-emerald-500 ml-2">Online</span>
  </div>
</div>
```

With:
```tsx
<div className="bg-gray-50 px-5 py-3.5 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
  <div className="flex items-center gap-3">
    <Image src={BOOTS_CHAT_AVATAR} alt="Boots" width={32} height={32} className="rounded-full" />
    <div>
      <span className="font-bold text-gray-900 text-sm">Boots AI</span>
      <span className="text-xs text-emerald-500 ml-2">Online</span>
    </div>
  </div>
  {currentStep > 1 && (
    <button onClick={handleStartOver} className="text-xs text-gray-400 hover:text-gray-600 transition-colors">
      Start Over
    </button>
  )}
</div>
```

**Step 4: Update summary "Edit" button to use handleEditFromSummary (line 394)**

Replace:
```tsx
<button onClick={handleEditDetails} className="px-4 py-3 text-gray-500 text-sm hover:text-gray-900 transition-colors">&larr; Edit</button>
```

With:
```tsx
<button onClick={handleEditFromSummary} className="px-4 py-3 text-gray-500 text-sm hover:text-gray-900 transition-colors">&larr; Edit</button>
```

**Step 5: Add colored industry cards (lines 258-271)**

Replace the industry grid button rendering:
```tsx
{INDUSTRIES.map((industry, i) => {
  const IconComponent = ICON_MAP[industry.icon];
  const isSelected = wizardData.industry === industry.id;
  return (
    <button key={industry.id} onClick={() => handleIndustrySelect(industry.id)}
      className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl border text-xs font-medium transition-all hover:-translate-y-0.5 hover:shadow-md ${isSelected ? 'border-[#F7B844] bg-[#F7B844]/5 text-[#F7B844]' : 'border-gray-200 text-gray-700 hover:border-[#F7B844]/30'}`}
      style={{ animationDelay: `${i * 50}ms` }}>
      {IconComponent && <IconComponent size={20} className={isSelected ? 'text-[#F7B844]' : 'text-gray-400'} />}
      {isSelected && <Check size={12} className="absolute top-1 right-1 text-[#F7B844]" />}
      <span>{industry.label}</span>
    </button>
  );
})}
```

With:
```tsx
{INDUSTRIES.map((industry, i) => {
  const IconComponent = ICON_MAP[industry.icon];
  const isSelected = wizardData.industry === industry.id;
  const color = industry.color;
  return (
    <button key={industry.id} onClick={() => handleIndustrySelect(industry.id)}
      className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl border text-xs font-medium transition-all hover:-translate-y-0.5 hover:shadow-md ${isSelected ? 'ring-1' : 'border-gray-200'}`}
      style={{
        animationDelay: `${i * 50}ms`,
        borderColor: isSelected ? color : undefined,
        backgroundColor: isSelected ? `${color}0D` : undefined,
        ...(isSelected ? { boxShadow: `0 0 0 1px ${color}` } : {}),
      }}
      onMouseEnter={(e) => {
        if (!isSelected) {
          e.currentTarget.style.borderColor = `${color}66`;
          e.currentTarget.style.backgroundColor = `${color}0D`;
        }
      }}
      onMouseLeave={(e) => {
        if (!isSelected) {
          e.currentTarget.style.borderColor = '';
          e.currentTarget.style.backgroundColor = '';
        }
      }}>
      {IconComponent && <IconComponent size={20} style={{ color }} />}
      {isSelected && <Check size={12} className="absolute top-1 right-1" style={{ color }} />}
      <span className={isSelected ? '' : 'text-gray-700'} style={isSelected ? { color } : undefined}>{industry.label}</span>
    </button>
  );
})}
```

**Step 6: Verify build**

Run: `npx tsc --noEmit && npm run build`
Expected: No new errors, build passes

**Step 7: Commit**

```bash
git add components/ProposalCreationWizard.tsx
git commit -m "feat: wizard polish — paw print avatar, start over, colored industry cards

- Swap chat avatar to compressed paw print (keep mascot for loading)
- Add Start Over button in header (visible after step 1)
- Edit on summary rewinds to step 2 with selections preserved
- Industry cards show unique accent colors per industry

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>"
```

---

### Task 3: Merge to main and push

**Step 1: Merge**
```bash
cd /Users/agentboots/AI/services/boots-proposal-system
git checkout main
git merge claude/jolly-dhawan --no-edit
```

**Step 2: Push**
```bash
git push
```
