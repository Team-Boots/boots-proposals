# Proposal Creation Wizard Redesign

**Date:** 2026-02-17
**Status:** Approved

## Overview

Replace the current multi-mode hero state in ProposalEditor with a single, immersive conversational wizard. The new experience feels like chatting with Boots — each step is a chat message followed by interactive selection cards. No forms, no templates, no robot icons.

## Color Palette

- **Midnight Blue (background):** `#152134`
- **Gold (accents, selections):** `#F7B844`
- **Chat container:** white with rounded corners, subtle shadow
- **Boots messages:** left-aligned, gray bubbles (`bg-gray-100`)
- **User selections:** right-aligned, navy bubbles (`bg-[var(--navy)]`)

## Section 1: Visual Layout

- Full-screen midnight blue (`#152134`) background
- Centered white chat container, max-width ~640px, rounded-2xl, shadow-2xl
- Boots mascot avatar (`builder3.jpg`) in the chat header area
- Chat messages scroll vertically; previous steps remain visible above
- Each step animates in after the previous selection
- Gold accents for selection highlights, buttons, and progress indicators

## Section 2: Conversation Flow

### Step 1 — Welcome & Path Choice

Boots greets by first name (from auth session):

> "Hey {firstName}! Ready to build something great? How do you want to start?"

Three selection cards:
- **Upload Docs** — "Drop a brief, SOW, or notes and I'll extract the details"
- **Chat with Boots** — "Tell me about the project and I'll handle the rest"
- **Start Blank** — "Jump straight into the editor"

Paths:
- "Start Blank" → creates empty proposal → opens ProposalEditor
- "Upload Docs" → drag-drop zone in chat → file processes → extracts details → jumps to Summary (Step 6)
- "Chat with Boots" → continues to Step 2

### Step 2 — Industry Selection

> "What industry is this project for?"

4-column grid of industry cards (icon + label):

| Technology | Healthcare | Marketing | Construction |
|------------|------------|-----------|--------------|
| Education | Retail / E-com | Legal | Finance |
| Food & Bev | Real Estate | Creative | Other |

Gold border on selection, auto-advance after brief delay. "Other" shows inline text input.

### Step 3 — Project Type (Context-Aware)

Based on industry selection:

> "Nice — what kind of {industry} project is this?"

Shows 4-6 project type cards relevant to the selected industry. Examples:
- **Technology:** Web App, Mobile App, AI/Automation, API Integration, Data Platform, Other
- **Healthcare:** Patient Portal, EHR Integration, Telehealth, Compliance System, Other
- **Marketing:** Brand Strategy, Social Media, SEO/Content, Paid Ads, Website Redesign, Other

Same gold highlight + auto-advance pattern.

### Step 4 — Budget & Timeline

> "Almost there! What's the budget range and timeline?"

Two side-by-side selection groups:

**Budget** (single-select pills): Under $5K | $5K-$15K | $15K-$50K | $50K+ | Not Sure

**Timeline** (single-select pills): 1-2 Weeks | 3-4 Weeks | 1-3 Months | 3+ Months | Flexible

### Step 5 — Project Description (Free Text)

> "Last thing — tell me about the project in your own words. What's the goal? Who's the client? Any must-haves?"

Chat-style text input at bottom with send button. Only free-text step in the flow.

### Step 6 — Summary & Generate

> "Here's what I've got! Look good?"

Styled summary card:
- Industry | Type | Budget | Timeline
- Description preview (truncated)

Two actions:
- **Generate Proposal** (gold primary button)
- **Edit Details** (text link, scrolls back up)

### Step 7 — Generation

Full-screen takeover with animated progress:
- Boots avatar with pulsing gold ring
- Sequential progress steps: Analyzing → Researching → Crafting → Polishing
- Progress bar underneath
- On complete → navigates to ProposalEditor with sections pre-filled

## Section 3: Data & Component Architecture

### New Component: `ProposalCreationWizard`

Location: `components/ProposalCreationWizard.tsx`

```ts
interface ProposalCreationWizardProps {
  userName: string;
  onComplete: (data: WizardData) => void;
  onSkip: () => void;
  onUpload: (file: File) => void;
}

interface WizardData {
  path: 'chat' | 'upload' | 'blank';
  industry: string | null;
  projectType: string | null;
  budgetRange: string | null;
  timeline: string | null;
  description: string;
}
```

Step progression tracked by `currentStep` number (1-7). Each step renders when previous is complete. Previous steps remain visible above.

### New Config: `lib/wizard-config.ts`

```ts
export const INDUSTRIES: { id: string; label: string; icon: string }[]
export const PROJECT_TYPES: Record<string, { id: string; label: string }[]>
export const BUDGET_RANGES: { id: string; label: string }[]
export const TIMELINE_OPTIONS: { id: string; label: string }[]
```

### Integration with ProposalEditor

- Replace current `showHero` state + hero UI with `<ProposalCreationWizard />`
- `onComplete(data)` → triggers existing AI generation endpoint
- `onSkip()` → creates empty proposal (existing behavior)
- `onUpload(file)` → uses existing file upload + extraction logic

### Removed

- `ProposalWizard.tsx` — old step wizard (fully replaced)
- Template grid/loading in ProposalEditor hero state
- 4-button hero input mode selector (notes, readme, wizard, chat)

### Kept

- `BootsChatPanel.tsx` — still used for in-editor support chat
- All ProposalEditor post-hero functionality (section editor, auto-save, version history)
- AI generation endpoint and file extraction logic

## Section 4: Animations & Polish

### Chat Messages
- Fade in + slide up: `opacity 0→1`, `translateY(12px)→0`, 300ms ease-out
- Typing indicator (3 bouncing dots) shows 600-800ms before each Boots message
- CSS-only animations (Tailwind + small `@keyframes` block)

### Selection Cards
- Hover: `translateY(-2px)` + shadow increase
- Selected: gold border + gold tint (`bg-[#F7B844]/5`) + checkmark fade-in
- Auto-advance: 400ms pause → typing indicator → next message

### Industry Grid
- Staggered entry: each card delays 50ms (12 cards = ~600ms cascade)

### Budget & Timeline Pills
- Selected: gold treatment matching cards
- Unselected: `opacity-60` fade

### Text Input (Step 5)
- Auto-growing textarea
- Send button pulses with gold glow when text is present

### Generation Screen (Step 7)
- Full-screen midnight blue overlay fade-in
- Boots avatar with pulsing gold ring (`@keyframes pulse-ring`)
- Progress steps light up sequentially with checkmark animation
- Subtle CSS particle/sparkle effect (4-5 floating dots)
- Progress bar fills over ~8-12 seconds

### Scroll Behavior
- `scrollIntoView({ behavior: 'smooth', block: 'end' })` for each new step
- Previous steps remain visible on scroll-up

### Mobile Responsiveness
- Industry grid: 4 cols → 3 (tablet) → 2 (mobile)
- Chat container: full-width on mobile (16px padding)
- Budget/timeline pills: stack vertically on small screens
- Generation screen: centered, scales naturally

### Dependencies
- Zero animation libraries — pure CSS/Tailwind only
