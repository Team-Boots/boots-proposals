# Wizard Polish Design — Feb 17, 2026

## Problem

The wizard summary screen's "Edit" button scrolls up but doesn't let users re-answer steps. Free tier users (5 proposals) need to verify everything before burning a generation. The mascot avatar is too compressed for small chat bubbles. The industry grid feels monochrome.

## Changes

### 1. True Edit / Start Over

**Summary screen "← Edit" becomes "← Start Over"**: Resets `currentStep` to 2 (industry), clears `completedSteps` from 2 onward. Previous selections stay in `wizardData` so cards show pre-selected state, but all steps are interactive again.

**Header "Start Over" link**: Always visible in chat header bar. Resets everything to step 1, clears all `completedSteps`, resets `wizardData` to defaults. Available at any point in the conversation.

### 2. Paw Print for Chat, Mascot for Loading

- `BOOTS_CHAT_AVATAR` = `compressedfootprint.jpeg` — used in BootsMessage, TypingIndicator, chat header
- `BOOTS_AVATAR` = `builder3.jpg` — used only on the loading/generating screen in ProposalEditor

### 3. Colored Industry Cards

Each industry gets a unique accent color applied to its icon (always visible) and as border/bg tint on hover/select.

| Industry | Color |
|----------|-------|
| Technology | `#3B82F6` (blue) |
| Healthcare | `#EC4899` (pink) |
| Marketing | `#F59E0B` (amber) |
| Construction | `#F97316` (orange) |
| Education | `#8B5CF6` (purple) |
| Retail | `#10B981` (emerald) |
| Legal | `#6366F1` (indigo) |
| Finance | `#14B8A6` (teal) |
| Food & Bev | `#EF4444` (red) |
| Real Estate | `#06B6D4` (cyan) |
| Creative | `#D946EF` (fuchsia) |
| Other | `#6B7280` (gray) |

Card states:
- **Default**: colored icon, gray border, white bg
- **Hover**: colored icon, `border-{color}/40`, `bg-{color}/5`
- **Selected**: colored icon, solid `border-{color}`, `bg-{color}/5`, gold checkmark

### Files Modified

- `lib/wizard-config.ts` — add `color` field to `IndustryOption` and each industry entry
- `components/ProposalCreationWizard.tsx` — all 4 changes (avatars, start over, colors, edit behavior)
