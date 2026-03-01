# Proposal Creation Wizard Redesign — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the current multi-mode hero state in ProposalEditor with an immersive conversational wizard that feels like chatting with Boots AI.

**Architecture:** A single new `ProposalCreationWizard` component replaces the hero state in `ProposalEditor`. It uses a step-progression pattern where each step renders as a chat message with interactive selection cards. A new `lib/wizard-config.ts` config file keeps industry/project-type/budget/timeline data separate from UI logic.

**Tech Stack:** Next.js 14 (App Router), React, Tailwind CSS, TypeScript. Zero animation libraries — all CSS keyframes + Tailwind utilities.

**Design Doc:** `docs/plans/2026-02-17-proposal-wizard-redesign-design.md`

---

## Task 1: Update CSS Variables — Gold & Midnight Blue

**Files:**
- Modify: `app/globals.css:4-6`

**Step 1: Update the CSS custom properties**

In `app/globals.css`, find the `:root` block and update these three lines:

```css
  --navy: #152134;
  --gold: #F7B844;
  --gold-dark: #D4901A;
```

The navy changes from `#0D1521` → `#152134` (slightly lighter, less harsh).
The gold changes from `#F5A623` → `#F7B844` (warmer, lighter gold).
Keep `--gold-dark` as-is for hover states.

**Step 2: Verify build**

Run: `npm run build`
Expected: Build succeeds. All existing components using `var(--navy)` and `var(--gold)` automatically pick up the new colors.

**Step 3: Commit**

```bash
git add app/globals.css
git commit -m "style: update brand colors — navy #152134, gold #F7B844"
```

---

## Task 2: Create Wizard Config — `lib/wizard-config.ts`

**Files:**
- Create: `lib/wizard-config.ts`

**Step 1: Create the config file**

```typescript
// lib/wizard-config.ts
// Data-driven config for the proposal creation wizard.
// Edit this file to add industries, project types, budgets, or timelines.

export interface IndustryOption {
  id: string;
  label: string;
  icon: string; // Lucide icon name
}

export interface ProjectTypeOption {
  id: string;
  label: string;
}

export interface SelectionOption {
  id: string;
  label: string;
}

export const INDUSTRIES: IndustryOption[] = [
  { id: 'technology', label: 'Technology', icon: 'Monitor' },
  { id: 'healthcare', label: 'Healthcare', icon: 'Heart' },
  { id: 'marketing', label: 'Marketing', icon: 'Megaphone' },
  { id: 'construction', label: 'Construction', icon: 'HardHat' },
  { id: 'education', label: 'Education', icon: 'GraduationCap' },
  { id: 'retail', label: 'Retail / E-com', icon: 'ShoppingBag' },
  { id: 'legal', label: 'Legal', icon: 'Scale' },
  { id: 'finance', label: 'Finance', icon: 'TrendingUp' },
  { id: 'food', label: 'Food & Bev', icon: 'UtensilsCrossed' },
  { id: 'real_estate', label: 'Real Estate', icon: 'Home' },
  { id: 'creative', label: 'Creative', icon: 'Palette' },
  { id: 'other', label: 'Other', icon: 'MoreHorizontal' },
];

export const PROJECT_TYPES: Record<string, ProjectTypeOption[]> = {
  technology: [
    { id: 'web_app', label: 'Web Application' },
    { id: 'mobile_app', label: 'Mobile App' },
    { id: 'ai_automation', label: 'AI / Automation' },
    { id: 'api_integration', label: 'API Integration' },
    { id: 'data_platform', label: 'Data Platform' },
    { id: 'other', label: 'Other' },
  ],
  healthcare: [
    { id: 'patient_portal', label: 'Patient Portal' },
    { id: 'ehr_integration', label: 'EHR Integration' },
    { id: 'telehealth', label: 'Telehealth' },
    { id: 'compliance', label: 'Compliance System' },
    { id: 'other', label: 'Other' },
  ],
  marketing: [
    { id: 'brand_strategy', label: 'Brand Strategy' },
    { id: 'social_media', label: 'Social Media' },
    { id: 'seo_content', label: 'SEO / Content' },
    { id: 'paid_ads', label: 'Paid Ads' },
    { id: 'website_redesign', label: 'Website Redesign' },
    { id: 'other', label: 'Other' },
  ],
  construction: [
    { id: 'project_management', label: 'Project Management' },
    { id: 'estimating', label: 'Estimating System' },
    { id: 'safety_compliance', label: 'Safety & Compliance' },
    { id: 'fleet_tracking', label: 'Fleet Tracking' },
    { id: 'other', label: 'Other' },
  ],
  education: [
    { id: 'lms', label: 'Learning Platform' },
    { id: 'student_portal', label: 'Student Portal' },
    { id: 'curriculum', label: 'Curriculum Tools' },
    { id: 'assessment', label: 'Assessment System' },
    { id: 'other', label: 'Other' },
  ],
  retail: [
    { id: 'ecommerce', label: 'E-commerce Store' },
    { id: 'inventory', label: 'Inventory System' },
    { id: 'pos', label: 'POS Integration' },
    { id: 'loyalty', label: 'Loyalty Program' },
    { id: 'other', label: 'Other' },
  ],
  legal: [
    { id: 'case_management', label: 'Case Management' },
    { id: 'document_automation', label: 'Document Automation' },
    { id: 'client_portal', label: 'Client Portal' },
    { id: 'billing', label: 'Billing System' },
    { id: 'other', label: 'Other' },
  ],
  finance: [
    { id: 'accounting', label: 'Accounting Tool' },
    { id: 'reporting', label: 'Financial Reporting' },
    { id: 'payment_processing', label: 'Payment Processing' },
    { id: 'compliance', label: 'Compliance / Audit' },
    { id: 'other', label: 'Other' },
  ],
  food: [
    { id: 'ordering', label: 'Online Ordering' },
    { id: 'reservation', label: 'Reservation System' },
    { id: 'delivery', label: 'Delivery Platform' },
    { id: 'menu_management', label: 'Menu Management' },
    { id: 'other', label: 'Other' },
  ],
  real_estate: [
    { id: 'listing_platform', label: 'Listing Platform' },
    { id: 'crm', label: 'Real Estate CRM' },
    { id: 'virtual_tours', label: 'Virtual Tours' },
    { id: 'property_management', label: 'Property Management' },
    { id: 'other', label: 'Other' },
  ],
  creative: [
    { id: 'portfolio', label: 'Portfolio Site' },
    { id: 'brand_identity', label: 'Brand Identity' },
    { id: 'content_platform', label: 'Content Platform' },
    { id: 'collaboration', label: 'Collaboration Tool' },
    { id: 'other', label: 'Other' },
  ],
  other: [
    { id: 'web_app', label: 'Web Application' },
    { id: 'mobile_app', label: 'Mobile App' },
    { id: 'ai_automation', label: 'AI / Automation' },
    { id: 'consulting', label: 'Consulting' },
    { id: 'design', label: 'Design Project' },
    { id: 'other', label: 'Other' },
  ],
};

export const BUDGET_RANGES: SelectionOption[] = [
  { id: 'under_5k', label: 'Under $5K' },
  { id: '5k_15k', label: '$5K – $15K' },
  { id: '15k_50k', label: '$15K – $50K' },
  { id: 'over_50k', label: '$50K+' },
  { id: 'not_sure', label: 'Not Sure' },
];

export const TIMELINE_OPTIONS: SelectionOption[] = [
  { id: '1_2_weeks', label: '1–2 Weeks' },
  { id: '3_4_weeks', label: '3–4 Weeks' },
  { id: '1_3_months', label: '1–3 Months' },
  { id: '3_plus_months', label: '3+ Months' },
  { id: 'flexible', label: 'Flexible' },
];

/**
 * Compile wizard selections into a notes string for the AI generation endpoint.
 * This matches the format expected by /api/generate-proposal.
 */
export function compileWizardNotes(data: {
  industry: string | null;
  projectType: string | null;
  budgetRange: string | null;
  timeline: string | null;
  description: string;
}): string {
  const industryLabel = INDUSTRIES.find((i) => i.id === data.industry)?.label || data.industry || '';
  const projectLabel =
    (data.industry && PROJECT_TYPES[data.industry]?.find((p) => p.id === data.projectType)?.label) ||
    data.projectType ||
    '';
  const budgetLabel = BUDGET_RANGES.find((b) => b.id === data.budgetRange)?.label || '';
  const timelineLabel = TIMELINE_OPTIONS.find((t) => t.id === data.timeline)?.label || '';

  return [
    industryLabel && `INDUSTRY: ${industryLabel}`,
    projectLabel && `PROJECT TYPE: ${projectLabel}`,
    data.description && `DESCRIPTION: ${data.description}`,
    budgetLabel && `BUDGET RANGE: ${budgetLabel}`,
    timelineLabel && `TIMELINE: ${timelineLabel}`,
  ]
    .filter(Boolean)
    .join('\n');
}
```

**Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit lib/wizard-config.ts`
Expected: No errors.

**Step 3: Commit**

```bash
git add lib/wizard-config.ts
git commit -m "feat: add wizard config — industries, project types, budgets, timelines"
```

---

## Task 3: Create `ProposalCreationWizard` Component — Shell + Step 1 (Welcome)

**Files:**
- Create: `components/ProposalCreationWizard.tsx`

This is the largest task. We build the component shell with the full-screen midnight blue layout, chat container, animation keyframes, and **Step 1 only** (Welcome & Path Choice).

**Step 1: Create the component file**

```tsx
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import {
  Upload,
  MessageSquare,
  FileText,
  Sparkles,
  Check,
  Send,
  Loader2,
  Monitor,
  Heart,
  Megaphone,
  HardHat,
  GraduationCap,
  ShoppingBag,
  Scale,
  TrendingUp,
  UtensilsCrossed,
  Home,
  Palette,
  MoreHorizontal,
} from 'lucide-react';
import {
  INDUSTRIES,
  PROJECT_TYPES,
  BUDGET_RANGES,
  TIMELINE_OPTIONS,
  compileWizardNotes,
} from '@/lib/wizard-config';
import type { IndustryOption } from '@/lib/wizard-config';

// Map icon string names from config to Lucide components
const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  Monitor,
  Heart,
  Megaphone,
  HardHat,
  GraduationCap,
  ShoppingBag,
  Scale,
  TrendingUp,
  UtensilsCrossed,
  Home,
  Palette,
  MoreHorizontal,
};

export interface WizardData {
  path: 'chat' | 'upload' | 'blank';
  industry: string | null;
  industryOther: string;
  projectType: string | null;
  projectTypeOther: string;
  budgetRange: string | null;
  timeline: string | null;
  description: string;
}

interface Props {
  userName: string;
  onComplete: (data: WizardData) => void;
  onSkip: () => void;
  onUpload: (file: File) => void;
}

const BOOTS_AVATAR = 'https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/builder3.jpg';

// ── Typing indicator (3 bouncing dots) ──
function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <Image src={BOOTS_AVATAR} alt="Boots" width={36} height={36} className="rounded-full shadow-sm flex-shrink-0" />
      <div className="bg-gray-100 rounded-2xl rounded-tl-none px-5 py-3 flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce [animation-delay:0ms]" />
        <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce [animation-delay:150ms]" />
        <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce [animation-delay:300ms]" />
      </div>
    </div>
  );
}

// ── Boots chat message bubble ──
function BootsMessage({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const [showTyping, setShowTyping] = useState(delay > 0);
  const [visible, setVisible] = useState(delay === 0);

  useEffect(() => {
    if (delay === 0) return;
    const typingTimer = setTimeout(() => {
      setShowTyping(false);
      setVisible(true);
    }, delay);
    return () => clearTimeout(typingTimer);
  }, [delay]);

  if (showTyping) return <TypingIndicator />;
  if (!visible) return null;

  return (
    <div className="flex gap-3 animate-fade-in-up">
      <Image src={BOOTS_AVATAR} alt="Boots" width={36} height={36} className="rounded-full shadow-sm flex-shrink-0" />
      <div className="bg-gray-100 rounded-2xl rounded-tl-none px-5 py-3 text-sm text-gray-800 shadow-sm max-w-[85%]">
        {children}
      </div>
    </div>
  );
}

// ── User selection bubble (appears after choosing) ──
function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex gap-3 justify-end animate-fade-in-up">
      <div className="bg-[var(--navy)] text-white rounded-2xl rounded-tr-none px-5 py-3 text-sm shadow-md max-w-[85%]">
        {text}
      </div>
    </div>
  );
}

export default function ProposalCreationWizard({ userName, onComplete, onSkip, onUpload }: Props) {
  const [currentStep, setCurrentStep] = useState(1);
  const [wizardData, setWizardData] = useState<WizardData>({
    path: 'chat',
    industry: null,
    industryOther: '',
    projectType: null,
    projectTypeOther: '',
    budgetRange: null,
    timeline: null,
    description: '',
  });

  // Track which steps have been "answered" (for showing user bubbles)
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when step changes
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [currentStep, completedSteps]);

  function advanceStep(step: number) {
    setCompletedSteps((prev) => new Set(prev).add(step));
    setTimeout(() => setCurrentStep(step + 1), 400);
  }

  function handlePathChoice(path: 'chat' | 'upload' | 'blank') {
    setWizardData((d) => ({ ...d, path }));
    if (path === 'blank') {
      onSkip();
      return;
    }
    if (path === 'upload') {
      fileInputRef.current?.click();
      return;
    }
    // path === 'chat' → advance to industry selection
    advanceStep(1);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onUpload(file);
    e.target.value = '';
  }

  function handleIndustrySelect(industryId: string) {
    setWizardData((d) => ({ ...d, industry: industryId }));
    if (industryId !== 'other') {
      advanceStep(2);
    }
  }

  function handleIndustryOtherSubmit() {
    if (wizardData.industryOther.trim()) {
      advanceStep(2);
    }
  }

  function handleProjectTypeSelect(typeId: string) {
    setWizardData((d) => ({ ...d, projectType: typeId }));
    if (typeId !== 'other') {
      advanceStep(3);
    }
  }

  function handleProjectTypeOtherSubmit() {
    if (wizardData.projectTypeOther.trim()) {
      advanceStep(3);
    }
  }

  function handleBudgetTimelineDone() {
    advanceStep(4);
  }

  function handleDescriptionSubmit() {
    if (wizardData.description.trim()) {
      advanceStep(5);
    }
  }

  function handleGenerate() {
    onComplete(wizardData);
  }

  function handleEditDetails() {
    // Scroll to top to let user re-review
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // Get the user-facing label for a completed selection
  function getIndustryLabel(): string {
    if (wizardData.industry === 'other') return wizardData.industryOther || 'Other';
    return INDUSTRIES.find((i) => i.id === wizardData.industry)?.label || '';
  }

  function getProjectTypeLabel(): string {
    if (wizardData.projectType === 'other') return wizardData.projectTypeOther || 'Other';
    const types = wizardData.industry ? PROJECT_TYPES[wizardData.industry] : [];
    return types?.find((t) => t.id === wizardData.projectType)?.label || '';
  }

  function getBudgetLabel(): string {
    return BUDGET_RANGES.find((b) => b.id === wizardData.budgetRange)?.label || 'Not specified';
  }

  function getTimelineLabel(): string {
    return TIMELINE_OPTIONS.find((t) => t.id === wizardData.timeline)?.label || 'Flexible';
  }

  const firstName = userName?.split(' ')[0] || 'there';

  return (
    <div className="min-h-screen bg-[#152134] flex items-start justify-center pt-8 pb-16 px-4">
      {/* Hidden file input for upload path */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="w-full max-w-[640px] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col" style={{ maxHeight: 'calc(100vh - 64px)' }}>
        {/* Chat header */}
        <div className="bg-gray-50 px-5 py-3.5 border-b border-gray-100 flex items-center gap-3 flex-shrink-0">
          <Image src={BOOTS_AVATAR} alt="Boots" width={32} height={32} className="rounded-full" />
          <div>
            <span className="font-bold text-gray-900 text-sm">Boots AI</span>
            <span className="text-xs text-emerald-500 ml-2">Online</span>
          </div>
        </div>

        {/* Chat body — scrollable */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-5">

          {/* ── Step 1: Welcome & Path Choice ── */}
          <BootsMessage>
            Hey {firstName}! 👋 Ready to build something great? How do you want to start?
          </BootsMessage>

          {!completedSteps.has(1) && currentStep === 1 && (
            <div className="grid gap-3 ml-12 animate-fade-in-up">
              <button
                onClick={() => handlePathChoice('upload')}
                className="flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-xl hover:border-[#F7B844]/50 hover:bg-[#F7B844]/5 transition-all text-left group"
              >
                <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-[#F7B844]/10 transition-colors">
                  <Upload size={18} className="text-[#F7B844]" />
                </div>
                <div>
                  <span className="font-medium text-gray-900 text-sm">Upload Docs</span>
                  <p className="text-xs text-gray-500">Drop a brief, SOW, or notes and I'll extract the details</p>
                </div>
              </button>

              <button
                onClick={() => handlePathChoice('chat')}
                className="flex items-center gap-3 p-4 bg-[#F7B844]/5 border border-[#F7B844]/20 rounded-xl hover:border-[#F7B844]/50 hover:bg-[#F7B844]/10 transition-all text-left group"
              >
                <div className="p-2 bg-[#F7B844]/10 rounded-lg group-hover:bg-[#F7B844]/20 transition-colors">
                  <MessageSquare size={18} className="text-[#F7B844]" />
                </div>
                <div>
                  <span className="font-medium text-gray-900 text-sm">Chat with Boots</span>
                  <p className="text-xs text-gray-500">Tell me about the project and I'll handle the rest</p>
                </div>
              </button>

              <button
                onClick={() => handlePathChoice('blank')}
                className="flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-xl hover:border-gray-300 hover:bg-gray-50 transition-all text-left group"
              >
                <div className="p-2 bg-gray-100 rounded-lg transition-colors">
                  <FileText size={18} className="text-gray-500" />
                </div>
                <div>
                  <span className="font-medium text-gray-900 text-sm">Start Blank</span>
                  <p className="text-xs text-gray-500">Jump straight into the editor</p>
                </div>
              </button>
            </div>
          )}

          {completedSteps.has(1) && <UserBubble text="Let's chat — tell me what you need!" />}

          {/* ── Step 2: Industry Selection ── */}
          {currentStep >= 2 && (
            <>
              <BootsMessage delay={completedSteps.has(2) ? 0 : 700}>
                What industry is this project for?
              </BootsMessage>

              {!completedSteps.has(2) && currentStep === 2 && (
                <div className="ml-12 animate-fade-in-up">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {INDUSTRIES.map((industry, i) => {
                      const IconComponent = ICON_MAP[industry.icon];
                      const isSelected = wizardData.industry === industry.id;
                      return (
                        <button
                          key={industry.id}
                          onClick={() => handleIndustrySelect(industry.id)}
                          className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-xs font-medium transition-all hover:-translate-y-0.5 hover:shadow-md ${
                            isSelected
                              ? 'border-[#F7B844] bg-[#F7B844]/5 text-[#F7B844]'
                              : 'border-gray-200 text-gray-700 hover:border-[#F7B844]/30'
                          }`}
                          style={{ animationDelay: `${i * 50}ms` }}
                        >
                          {IconComponent && <IconComponent size={20} className={isSelected ? 'text-[#F7B844]' : 'text-gray-400'} />}
                          {isSelected && <Check size={12} className="absolute top-1 right-1 text-[#F7B844]" />}
                          <span>{industry.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {wizardData.industry === 'other' && (
                    <div className="flex gap-2 mt-3">
                      <input
                        type="text"
                        value={wizardData.industryOther}
                        onChange={(e) => setWizardData((d) => ({ ...d, industryOther: e.target.value }))}
                        placeholder="Type your industry..."
                        className="flex-1 px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#F7B844]"
                        autoFocus
                        onKeyDown={(e) => e.key === 'Enter' && handleIndustryOtherSubmit()}
                      />
                      <button
                        onClick={handleIndustryOtherSubmit}
                        disabled={!wizardData.industryOther.trim()}
                        className="px-4 py-2.5 bg-[#F7B844] text-[#152134] font-bold text-sm rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
                      >
                        Go
                      </button>
                    </div>
                  )}
                </div>
              )}

              {completedSteps.has(2) && <UserBubble text={getIndustryLabel()} />}
            </>
          )}

          {/* ── Step 3: Project Type (Context-Aware) ── */}
          {currentStep >= 3 && (
            <>
              <BootsMessage delay={completedSteps.has(3) ? 0 : 700}>
                Nice — what kind of <strong>{getIndustryLabel()}</strong> project is this?
              </BootsMessage>

              {!completedSteps.has(3) && currentStep === 3 && (
                <div className="ml-12 animate-fade-in-up">
                  <div className="grid grid-cols-2 gap-2">
                    {(PROJECT_TYPES[wizardData.industry || 'other'] || PROJECT_TYPES.other).map((pt, i) => {
                      const isSelected = wizardData.projectType === pt.id;
                      return (
                        <button
                          key={pt.id}
                          onClick={() => handleProjectTypeSelect(pt.id)}
                          className={`p-3 rounded-xl border text-sm font-medium transition-all hover:-translate-y-0.5 hover:shadow-md text-left ${
                            isSelected
                              ? 'border-[#F7B844] bg-[#F7B844]/5 text-[#F7B844]'
                              : 'border-gray-200 text-gray-700 hover:border-[#F7B844]/30'
                          }`}
                          style={{ animationDelay: `${i * 50}ms` }}
                        >
                          {pt.label}
                        </button>
                      );
                    })}
                  </div>
                  {wizardData.projectType === 'other' && (
                    <div className="flex gap-2 mt-3">
                      <input
                        type="text"
                        value={wizardData.projectTypeOther}
                        onChange={(e) => setWizardData((d) => ({ ...d, projectTypeOther: e.target.value }))}
                        placeholder="Describe the project type..."
                        className="flex-1 px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#F7B844]"
                        autoFocus
                        onKeyDown={(e) => e.key === 'Enter' && handleProjectTypeOtherSubmit()}
                      />
                      <button
                        onClick={handleProjectTypeOtherSubmit}
                        disabled={!wizardData.projectTypeOther.trim()}
                        className="px-4 py-2.5 bg-[#F7B844] text-[#152134] font-bold text-sm rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
                      >
                        Go
                      </button>
                    </div>
                  )}
                </div>
              )}

              {completedSteps.has(3) && <UserBubble text={getProjectTypeLabel()} />}
            </>
          )}

          {/* ── Step 4: Budget & Timeline ── */}
          {currentStep >= 4 && (
            <>
              <BootsMessage delay={completedSteps.has(4) ? 0 : 700}>
                Almost there! What's the budget range and timeline?
              </BootsMessage>

              {!completedSteps.has(4) && currentStep === 4 && (
                <div className="ml-12 space-y-4 animate-fade-in-up">
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Budget</p>
                    <div className="flex flex-wrap gap-2">
                      {BUDGET_RANGES.map((b) => (
                        <button
                          key={b.id}
                          onClick={() => setWizardData((d) => ({ ...d, budgetRange: d.budgetRange === b.id ? null : b.id }))}
                          className={`px-3.5 py-2 rounded-full border text-xs font-medium transition-all ${
                            wizardData.budgetRange === b.id
                              ? 'border-[#F7B844] bg-[#F7B844]/10 text-[#F7B844]'
                              : 'border-gray-200 text-gray-600 opacity-80 hover:opacity-100 hover:border-gray-300'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Timeline</p>
                    <div className="flex flex-wrap gap-2">
                      {TIMELINE_OPTIONS.map((t) => (
                        <button
                          key={t.id}
                          onClick={() => setWizardData((d) => ({ ...d, timeline: d.timeline === t.id ? null : t.id }))}
                          className={`px-3.5 py-2 rounded-full border text-xs font-medium transition-all ${
                            wizardData.timeline === t.id
                              ? 'border-[#F7B844] bg-[#F7B844]/10 text-[#F7B844]'
                              : 'border-gray-200 text-gray-600 opacity-80 hover:opacity-100 hover:border-gray-300'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={handleBudgetTimelineDone}
                    className="w-full py-2.5 bg-[#F7B844] text-[#152134] font-bold text-sm rounded-lg hover:opacity-90 transition-opacity"
                  >
                    Continue
                  </button>
                </div>
              )}

              {completedSteps.has(4) && (
                <UserBubble text={`${getBudgetLabel()} · ${getTimelineLabel()}`} />
              )}
            </>
          )}

          {/* ── Step 5: Project Description (Free Text) ── */}
          {currentStep >= 5 && (
            <>
              <BootsMessage delay={completedSteps.has(5) ? 0 : 700}>
                Last thing — tell me about the project in your own words. What's the goal? Who's the client? Any must-haves?
              </BootsMessage>

              {!completedSteps.has(5) && currentStep === 5 && (
                <div className="ml-12 animate-fade-in-up">
                  <div className="relative">
                    <textarea
                      value={wizardData.description}
                      onChange={(e) => setWizardData((d) => ({ ...d, description: e.target.value }))}
                      placeholder="e.g. Building a Voice AI Receptionist for a med spa that handles booking, FAQs, and after-hours calls..."
                      className="w-full min-h-[100px] max-h-[200px] px-4 py-3 pr-12 bg-white border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#F7B844] resize-none"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleDescriptionSubmit();
                        }
                      }}
                    />
                    <button
                      onClick={handleDescriptionSubmit}
                      disabled={!wizardData.description.trim()}
                      className={`absolute bottom-3 right-3 p-2 rounded-lg transition-all ${
                        wizardData.description.trim()
                          ? 'bg-[#F7B844] text-[#152134] shadow-md animate-pulse-gold'
                          : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              )}

              {completedSteps.has(5) && (
                <UserBubble text={wizardData.description.length > 120 ? wizardData.description.slice(0, 120) + '...' : wizardData.description} />
              )}
            </>
          )}

          {/* ── Step 6: Summary & Generate ── */}
          {currentStep >= 6 && (
            <>
              <BootsMessage delay={completedSteps.has(6) ? 0 : 700}>
                Here's what I've got! Look good?
              </BootsMessage>

              {currentStep === 6 && (
                <div className="ml-12 animate-fade-in-up">
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 space-y-3">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <span className="text-gray-400 text-xs block">Industry</span>
                        <span className="font-medium text-gray-900">{getIndustryLabel()}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 text-xs block">Type</span>
                        <span className="font-medium text-gray-900">{getProjectTypeLabel()}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 text-xs block">Budget</span>
                        <span className="font-medium text-gray-900">{getBudgetLabel()}</span>
                      </div>
                      <div>
                        <span className="text-gray-400 text-xs block">Timeline</span>
                        <span className="font-medium text-gray-900">{getTimelineLabel()}</span>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-gray-200">
                      <span className="text-gray-400 text-xs block mb-1">Description</span>
                      <p className="text-sm text-gray-700">{wizardData.description}</p>
                    </div>
                  </div>

                  <div className="flex gap-3 mt-4">
                    <button
                      onClick={handleGenerate}
                      className="flex-1 flex items-center justify-center gap-2 py-3 bg-[#F7B844] text-[#152134] font-bold text-sm rounded-xl hover:opacity-90 transition-opacity shadow-lg"
                    >
                      <Sparkles size={16} />
                      Generate Proposal
                    </button>
                    <button
                      onClick={handleEditDetails}
                      className="px-4 py-3 text-gray-500 text-sm hover:text-gray-900 transition-colors"
                    >
                      ← Edit
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
```

**Step 2: Add CSS keyframes to globals.css**

Add these animations at the bottom of `app/globals.css`:

```css
/* Wizard chat animations */
@keyframes fade-in-up {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes pulse-gold {
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(247, 184, 68, 0.4);
  }
  50% {
    box-shadow: 0 0 0 8px rgba(247, 184, 68, 0);
  }
}

.animate-fade-in-up {
  animation: fade-in-up 0.3s ease-out both;
}

.animate-pulse-gold {
  animation: pulse-gold 2s ease-in-out infinite;
}
```

**Step 3: Verify build**

Run: `npm run build`
Expected: Build succeeds without errors. Component isn't used yet, just created.

**Step 4: Commit**

```bash
git add components/ProposalCreationWizard.tsx app/globals.css
git commit -m "feat: add ProposalCreationWizard component with conversational flow"
```

---

## Task 4: Integrate Wizard into ProposalEditor — Replace Hero State

**Files:**
- Modify: `components/ProposalEditor.tsx`

This task wires the new wizard into ProposalEditor, replacing the current hero UI.

**Step 1: Update imports**

At the top of `ProposalEditor.tsx`, replace:
```typescript
import ProposalWizard from './ProposalWizard';
```
with:
```typescript
import ProposalCreationWizard from './ProposalCreationWizard';
import type { WizardData } from './ProposalCreationWizard';
import { compileWizardNotes } from '@/lib/wizard-config';
```

**Step 2: Add userName state**

Inside the `ProposalEditor` component, after the existing `useEffect` that fetches clients/templates (around line 188-199), add a state for the user's display name:

```typescript
const [userName, setUserName] = useState('');

useEffect(() => {
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
  supabase.auth.getUser().then(({ data: { user } }) => {
    if (user) {
      setUserName(
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split('@')[0] ||
        'there'
      );
    }
  });
}, []);
```

**Step 3: Add wizard completion handler**

Add this function inside `ProposalEditor`, after the existing `handleGenerateFromNotes` function (around line 431):

```typescript
async function handleWizardComplete(wizardResult: WizardData) {
  const compiledNotes = compileWizardNotes({
    industry: wizardResult.industry,
    projectType: wizardResult.projectType,
    budgetRange: wizardResult.budgetRange,
    timeline: wizardResult.timeline,
    description: wizardResult.description,
  });
  setNotes(compiledNotes);
  setGenerating(true);
  try {
    const projectType = wizardResult.projectType || wizardResult.industry || undefined;
    const parsed = await fetchGenerateProposal(compiledNotes, projectType);
    if (!parsed) return;
    setData((prev) => ({
      ...prev,
      ...parsed,
      about_section: (parsed.about_section as typeof prev.about_section) || prev.about_section,
      next_steps: (parsed.next_steps as typeof prev.next_steps) || prev.next_steps,
      client_id: prev.client_id,
      images: prev.images,
    }));
    setShowHero(false);
    setTab('Cover');
  } finally {
    setGenerating(false);
  }
}
```

**Step 4: Replace the hero rendering block**

Find the block starting at approximately line 1206:

```tsx
{showHero ? (
  heroInputMode === 'chat' ? (
    ...
```

Replace the **entire** `{showHero ? (...)` block (everything from `{showHero ? (` through the matching `) : (` before `/* ── EDITOR STATE ── */`) with:

```tsx
{showHero ? (
  isProcessing ? (
    /* ── LOADING/GENERATION STATE ── */
    <div className="min-h-screen bg-[#152134] flex items-center justify-center">
      <div className="text-center">
        <div className="relative mx-auto w-20 h-20 mb-8">
          <Image
            src="https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/builder3.jpg"
            alt="Boots"
            width={80}
            height={80}
            className="rounded-full"
          />
          <div className="absolute inset-0 rounded-full border-2 border-[#F7B844] animate-ping opacity-30" />
        </div>
        <div className="space-y-3 mb-8">
          {LOADING_STEPS.map((step, i) => (
            <div
              key={step}
              className={`flex items-center gap-3 text-sm transition-all duration-500 ${
                i <= loadingStep ? 'text-white opacity-100' : 'text-white/30 opacity-50'
              }`}
            >
              {i < loadingStep ? (
                <Check size={16} className="text-[#F7B844]" />
              ) : i === loadingStep ? (
                <Loader2 size={16} className="animate-spin text-[#F7B844]" />
              ) : (
                <div className="w-4 h-4 rounded-full border border-white/20" />
              )}
              {step}
            </div>
          ))}
        </div>
        <div className="w-64 mx-auto h-1 bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#F7B844] rounded-full transition-all duration-1000"
            style={{ width: `${((loadingStep + 1) / LOADING_STEPS.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  ) : (
    <ProposalCreationWizard
      userName={userName}
      onComplete={handleWizardComplete}
      onSkip={() => setShowHero(false)}
      onUpload={processFile}
    />
  )
) : (
```

The rest (the editor state after the `:`) stays the same.

**Step 5: Remove unused state and imports**

Remove `heroInputMode` state declaration (line ~121):
```typescript
// DELETE this line:
const [heroInputMode, setHeroInputMode] = useState<'none' | 'notes' | 'readme' | 'wizard' | 'chat'>('chat');
```

Remove the `readme` state (line ~103) and `handleParseReadme` function (~351-384) since they're no longer accessible from the hero.

Remove unused imports: `ClipboardList`, `BookmarkPlus`, `FileUp` from the lucide-react import. Add `Image` from `next/image` and `Check` if not already imported.

Remove the `ProposalWizard` import that was replaced in Step 1.

**Step 6: Verify build**

Run: `npm run build`
Expected: Build succeeds. The `/new` route now shows the new wizard.

**Step 7: Commit**

```bash
git add components/ProposalEditor.tsx
git commit -m "feat: integrate ProposalCreationWizard, replace old hero state"
```

---

## Task 5: Delete Old ProposalWizard Component

**Files:**
- Delete: `components/ProposalWizard.tsx`

**Step 1: Verify no remaining imports**

Run: `grep -r "ProposalWizard" --include="*.tsx" --include="*.ts" components/ app/ lib/`
Expected: No results (we already removed the import in Task 4).

**Step 2: Delete the file**

```bash
rm components/ProposalWizard.tsx
```

**Step 3: Verify build**

Run: `npm run build`
Expected: Build succeeds.

**Step 4: Commit**

```bash
git add -A
git commit -m "chore: remove old ProposalWizard component (replaced by ProposalCreationWizard)"
```

---

## Task 6: Generation Loading Screen Polish

**Files:**
- Modify: `components/ProposalEditor.tsx` (the loading state added in Task 4)
- Modify: `app/globals.css`

**Step 1: Add pulse-ring keyframe to globals.css**

```css
@keyframes pulse-ring {
  0% {
    transform: scale(1);
    opacity: 0.6;
  }
  50% {
    transform: scale(1.15);
    opacity: 0;
  }
  100% {
    transform: scale(1);
    opacity: 0;
  }
}

.animate-pulse-ring {
  animation: pulse-ring 1.5s ease-out infinite;
}
```

**Step 2: Update the loading state in ProposalEditor**

Replace `animate-ping` on the border div with `animate-pulse-ring` for smoother effect:
```tsx
<div className="absolute inset-0 rounded-full border-2 border-[#F7B844] animate-pulse-ring" />
```

**Step 3: Verify build**

Run: `npm run build`
Expected: Build succeeds.

**Step 4: Commit**

```bash
git add app/globals.css components/ProposalEditor.tsx
git commit -m "style: polish generation loading screen with pulse-ring animation"
```

---

## Task 7: Mobile Responsiveness Pass

**Files:**
- Modify: `components/ProposalCreationWizard.tsx`

**Step 1: Audit and fix responsive breakpoints**

In `ProposalCreationWizard.tsx`, verify these responsive behaviors:

1. Industry grid: already `grid-cols-2 sm:grid-cols-4` — good
2. Chat container: add responsive padding. Change the outer wrapper:
   ```tsx
   <div className="min-h-screen bg-[#152134] flex items-start justify-center pt-4 sm:pt-8 pb-16 px-2 sm:px-4">
   ```
3. Container max-height on mobile: change `style` to:
   ```tsx
   style={{ maxHeight: 'calc(100vh - 32px)' }}
   ```
   And add `sm:max-h-[calc(100vh-64px)]` via Tailwind instead of inline style if possible.
4. Budget/timeline pills: already using `flex flex-wrap` — good on mobile.

**Step 2: Verify on mobile viewport**

Run: `npm run dev` and test at 375px width in browser DevTools.
Expected: No horizontal overflow, all elements readable, industry grid shows 2 columns.

**Step 3: Commit**

```bash
git add components/ProposalCreationWizard.tsx
git commit -m "style: mobile responsiveness for ProposalCreationWizard"
```

---

## Task 8: Smoke Test & Final Verification

**Files:** None (testing only)

**Step 1: Run type check**

Run: `npx tsc --noEmit`
Expected: No errors.

**Step 2: Run build**

Run: `npm run build`
Expected: Clean build, no warnings related to wizard.

**Step 3: Run existing tests**

Run: `npm test`
Expected: All existing tests pass. (No new tests — this is a UI-only component with no business logic to unit test. The `compileWizardNotes` function in `wizard-config.ts` could have a test but is trivially testable by the build succeeding.)

**Step 4: Manual smoke test checklist**

Run `npm run dev` and verify:
- [ ] `/new` route shows midnight blue background with white chat container
- [ ] Boots greeting shows user's first name
- [ ] "Start Blank" opens empty editor
- [ ] "Upload Docs" opens file picker
- [ ] "Chat with Boots" advances to industry selection
- [ ] Industry grid shows 12 cards, selecting one auto-advances
- [ ] Project types are context-aware (change based on industry)
- [ ] Budget/timeline pills work, Continue button advances
- [ ] Description textarea has send button with gold pulse
- [ ] Summary card shows all selections correctly
- [ ] "Generate Proposal" triggers AI generation with loading screen
- [ ] Loading screen shows progress steps
- [ ] After generation, editor opens with pre-filled sections
- [ ] Responsive on mobile (375px width)

**Step 5: Final commit (if any fixes needed)**

```bash
git add -A
git commit -m "fix: smoke test fixes for proposal creation wizard"
```

---

## Summary of Files

| Action | File |
|--------|------|
| Modify | `app/globals.css` (colors + animations) |
| Create | `lib/wizard-config.ts` (data config) |
| Create | `components/ProposalCreationWizard.tsx` (main component) |
| Modify | `components/ProposalEditor.tsx` (integration) |
| Delete | `components/ProposalWizard.tsx` (old wizard) |

**Total: 8 tasks, ~5 files touched, estimated 45-60 minutes.**
