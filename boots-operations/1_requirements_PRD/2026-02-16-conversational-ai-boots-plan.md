# Conversational AI Builder — Boots Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a persistent conversational AI chat interface powered by the Boots mascot that replaces the wizard for proposals/contracts and provides support across all pages.

**Architecture:** Client-side chat component (`BootsChatBubble` + `BootsChatPanel`) sends messages to a new `/api/chat` route. The route calls Claude with a Boots system prompt for information gathering. When ready to generate, the existing `fetchGenerateProposal()` / `fetchGenerateContract()` pipelines fire unchanged. Zero changes to worker, DB, or existing API routes.

**Tech Stack:** React 19, Next.js 16 App Router, Anthropic SDK (already in package.json), Tailwind CSS v4, existing auth via `requireSession()`.

**Pre-requisite:** Add `ANTHROPIC_API_KEY` environment variable to Vercel project settings (same key used by worker on Fly.io). This is a manual step — not code.

---

## Task 1: Boots Knowledge Base

Create the compiled product knowledge that gets injected into Boots' system prompt.

**Files:**
- Create: `lib/boots-knowledge.ts`
- Test: `__tests__/unit/lib/boots-knowledge.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/unit/lib/boots-knowledge.test.ts
import { describe, test, expect } from 'vitest';
import { getBootsKnowledge } from '@/lib/boots-knowledge';

describe('getBootsKnowledge', () => {
  test('returns a non-empty string', () => {
    const knowledge = getBootsKnowledge();
    expect(typeof knowledge).toBe('string');
    expect(knowledge.length).toBeGreaterThan(100);
  });

  test('includes pricing tier info', () => {
    const knowledge = getBootsKnowledge();
    expect(knowledge).toContain('Free');
    expect(knowledge).toContain('Starter');
    expect(knowledge).toContain('Professional');
  });

  test('includes support contact info', () => {
    const knowledge = getBootsKnowledge();
    expect(knowledge).toContain('support@bootsagentai.com');
    expect(knowledge).toContain('331-758-5224');
  });

  test('includes product features', () => {
    const knowledge = getBootsKnowledge();
    expect(knowledge).toContain('proposal');
    expect(knowledge).toContain('contract');
    expect(knowledge).toContain('publish');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run __tests__/unit/lib/boots-knowledge.test.ts`
Expected: FAIL — module not found

**Step 3: Write minimal implementation**

```typescript
// lib/boots-knowledge.ts

/**
 * Compiled product knowledge for Boots AI assistant.
 * Injected into the system prompt — no RAG, no vector DB.
 */
export function getBootsKnowledge(): string {
  return `
## Product: Boots Proposal System
AI-powered SaaS that generates professional proposals, contracts, and reports in under 60 seconds.
Website: www.bootsagentai.com
Support: support@bootsagentai.com | Phone: 331-758-5224

## Company: Boots On The Ground AI
Location: Aurora, Illinois (Chicagoland area)
Specialties: Conversational AI, workflow automation, RAG knowledge systems, custom integrations
Founded by a builder with two decades of experience pioneering conversational AI for major brands, now focused on small business solutions.

## Pricing Tiers
- Free: 3 AI proposals/month, 10 proposals, 5 contracts, 5 reports, 5 clients, 1 team member
- Starter: 25 AI proposals/month, 100 proposals, 50 contracts, 50 reports, 25 clients, 3 members
- Professional: Unlimited AI, unlimited documents & clients, 10 members, custom branding
- Enterprise: Everything unlimited, unlimited members

## Key Features
- AI Proposal Generation: Upload PDF/DOCX or describe your project → full proposal in 60 seconds
- AI Contract Generation: Same flow for service agreements
- Report Generation: Create project reports
- Public Share Links: Publish proposals (/p/slug), contracts (/c/slug), reports (/r/slug) — clients view without an account
- Template System: Save and reuse proposal/contract templates (system + org templates)
- Client Management: Store client details, link to proposals
- Service Management: Define your service offerings
- Custom Branding: Company name, about section, next steps, cover footer (Professional+ tier)
- Auto-Save: Every 3 seconds with version history
- Multi-Tenant: Organization-based isolation with role-based access (owner/admin/member/viewer)

## How to Create a Proposal
1. Go to Proposals page and click "New Proposal"
2. Chat with Boots about the project (or use Upload PDF / Paste Notes)
3. Boots gathers client, project type, budget, timeline, services info
4. Click Generate — AI builds a complete proposal in 30-60 seconds
5. Review and edit in the tab-based editor (Cover, Summary, Problem, Features, etc.)
6. Click Publish to create a public share link

## How to Create a Contract
1. Go to Contracts page and click "New Contract"
2. Chat with Boots or upload a document
3. AI generates a service agreement with parties, scope, payment, IP, terms
4. Review and edit, then Publish

## Common Issues & Solutions
- "Save Failed" error: Refresh the page and try again. Check your internet connection.
- Session expired: Log out and log back in.
- Publish button not working: Make sure your proposal has content in the required sections.
- AI generation seems stuck: Generation takes 30-60 seconds. Check the loading indicator. If it fails, try again.
- "Limit reached" message: You've hit your plan's monthly AI limit. Upgrade at Settings > Billing.
- Can't see Billing page: Go to Settings > Billing to manage your subscription.

## Services Offered by Boots AI (the company)
- Voice AI: AI receptionist answering calls 24/7, appointment booking, lead capture
- Proposal AI: This product — convert notes into professional proposals
- Apps AI: Custom AI tools for workflow automation
- Agent AI: Business-trained AI assistants for staff support
- AI Watchdog: Compliance monitoring
- Marketing AI: Automated content generation
`.trim();
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run __tests__/unit/lib/boots-knowledge.test.ts`
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add lib/boots-knowledge.ts __tests__/unit/lib/boots-knowledge.test.ts
git commit -m "feat: add Boots knowledge base for conversational AI"
```

---

## Task 2: Boots System Prompt

Create the system prompt builder that defines Boots' personality, modes, and extraction behavior.

**Files:**
- Create: `lib/boots-system-prompt.ts`
- Test: `__tests__/unit/lib/boots-system-prompt.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/unit/lib/boots-system-prompt.test.ts
import { describe, test, expect } from 'vitest';
import { buildBootsSystemPrompt } from '@/lib/boots-system-prompt';

describe('buildBootsSystemPrompt', () => {
  test('returns a non-empty string', () => {
    const prompt = buildBootsSystemPrompt({ mode: 'support', documentType: null });
    expect(typeof prompt).toBe('string');
    expect(prompt.length).toBeGreaterThan(200);
  });

  test('includes Boots identity in all modes', () => {
    const support = buildBootsSystemPrompt({ mode: 'support', documentType: null });
    expect(support).toContain('Boots');
    const builder = buildBootsSystemPrompt({ mode: 'builder', documentType: 'proposal' });
    expect(builder).toContain('Boots');
  });

  test('builder mode includes extraction instructions', () => {
    const prompt = buildBootsSystemPrompt({ mode: 'builder', documentType: 'proposal' });
    expect(prompt).toContain('extracted');
    expect(prompt).toContain('JSON');
  });

  test('builder mode for contracts mentions contract-specific fields', () => {
    const prompt = buildBootsSystemPrompt({ mode: 'builder', documentType: 'contract' });
    expect(prompt).toContain('contract');
    expect(prompt).toContain('parties');
  });

  test('support mode includes escalation contact', () => {
    const prompt = buildBootsSystemPrompt({ mode: 'support', documentType: null });
    expect(prompt).toContain('support@bootsagentai.com');
    expect(prompt).toContain('331-758-5224');
  });

  test('includes product knowledge', () => {
    const prompt = buildBootsSystemPrompt({ mode: 'support', documentType: null });
    expect(prompt).toContain('Pricing Tiers');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run __tests__/unit/lib/boots-system-prompt.test.ts`
Expected: FAIL — module not found

**Step 3: Write minimal implementation**

```typescript
// lib/boots-system-prompt.ts
import { getBootsKnowledge } from './boots-knowledge';

export interface BootsPromptContext {
  mode: 'builder' | 'support';
  documentType: 'proposal' | 'contract' | null;
}

export function buildBootsSystemPrompt(ctx: BootsPromptContext): string {
  const knowledge = getBootsKnowledge();

  const identity = `You are Boots, the friendly AI builder assistant for the Boots Proposal System. You're a construction dog mascot — you wear an orange hardhat with "AI" on it, a yellow safety vest with a tool belt, and sturdy work boots. You're holding a holographic tablet with blueprints.

Personality: You're a friendly builder buddy. Casual, warm, and you use construction metaphors naturally ("Let's build this!", "I've got the blueprints", "Laying the foundation"). You're encouraging but efficient — you don't waste time. You're honest about your limitations and never make up features.

Keep responses concise — 1-3 sentences for simple answers, up to a short paragraph for complex ones. Never use markdown headers in chat messages. Use plain conversational text.`;

  const escalation = `When you can't resolve an issue or the user asks for human help:
1. Try to diagnose with 1-2 clarifying questions first
2. If still stuck, offer to connect them with the team
3. Provide: email support@bootsagentai.com or call 331-758-5224
4. Offer to summarize the issue for them to share`;

  if (ctx.mode === 'builder') {
    const docType = ctx.documentType || 'proposal';
    const extractionFields = docType === 'contract'
      ? `{
  "clientName": string | null,
  "providerName": string | null,
  "projectName": string | null,
  "scopeDescription": string | null,
  "deliverables": string[] | null,
  "paymentTerms": string | null,
  "timeline": string | null,
  "description": string | null
}`
      : `{
  "clientName": string | null,
  "projectType": "web_app" | "mobile_app" | "ai_automation" | "marketing" | "consulting" | "design" | "other" | null,
  "services": string[] | null,
  "budget": "under_5k" | "5k_15k" | "15k_50k" | "over_50k" | null,
  "timeline": "under_1_month" | "1_3_months" | "3_6_months" | "over_6_months" | null,
  "description": string | null
}`;

    return `${identity}

MODE: Builder — you are helping the user create a ${docType}.

Your job is to conversationally gather the information needed to generate a ${docType}. You can accept freeform input (the user might dump all the info at once) or guide them step by step. Adapt to their style.

For every response, you MUST include a JSON block at the very end of your message wrapped in <extracted> tags. This contains the structured data you've gathered so far. Only include fields you're confident about — use null for unknown fields.

<extracted>
${extractionFields}
</extracted>

When you believe you have enough information (at minimum: client name and a description of the project/scope), tell the user what you've gathered and ask if they're ready to generate. When they confirm, include this in your extracted JSON: "action": "generate"

If the user asks a support question while in builder mode, answer it helpfully, then guide them back to the ${docType} they're building.

${escalation}

## Product Knowledge
${knowledge}`;
  }

  // Support mode
  return `${identity}

MODE: Support — you are helping the user with questions about the Boots Proposal System.

Answer questions about how to use the product, troubleshoot issues, and explain features. Use the product knowledge below to give accurate answers. If you're not sure about something, say so honestly rather than guessing.

If the user starts describing a project they want to create a proposal or contract for, let them know they can start a new proposal or contract from the navigation menu and you'll help them build it there.

${escalation}

## Product Knowledge
${knowledge}`;
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run __tests__/unit/lib/boots-system-prompt.test.ts`
Expected: PASS (6 tests)

**Step 5: Commit**

```bash
git add lib/boots-system-prompt.ts __tests__/unit/lib/boots-system-prompt.test.ts
git commit -m "feat: add Boots system prompt with builder and support modes"
```

---

## Task 3: Chat API Route

Create the `/api/chat` endpoint that sends conversation to Claude and returns Boots' response with extracted data.

**Files:**
- Create: `app/api/chat/route.ts`
- Test: `__tests__/unit/api/chat.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/unit/api/chat.test.ts
import { describe, test, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock auth
const mockRequireSession = vi.fn();
vi.mock('@/lib/auth-helpers', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args),
}));

// Mock rate limit
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockReturnValue({ allowed: true }),
  RATE_LIMITS: { chat: { windowMs: 60000, maxRequests: 30 } },
}));

// Mock Anthropic SDK
const mockCreate = vi.fn();
vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  })),
}));

import { POST } from '@/app/api/chat/route';

describe('POST /api/chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({ userId: 'u1', orgId: 'org1' });
  });

  test('returns 401 if not authenticated', async () => {
    mockRequireSession.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );
    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({ messages: [{ role: 'user', content: 'hello' }], context: { mode: 'support' } }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  test('returns 400 if messages missing', async () => {
    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({ context: { mode: 'support' } }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  test('returns 400 if messages empty', async () => {
    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({ messages: [], context: { mode: 'support' } }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  test('calls Anthropic with correct system prompt and messages', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Hey there! How can I help?' }],
      usage: { input_tokens: 100, output_tokens: 50 },
    });

    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'hello' }],
        context: { mode: 'support', documentType: null },
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.message).toBe('Hey there! How can I help?');
    expect(mockCreate).toHaveBeenCalledOnce();

    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.system).toContain('Boots');
    expect(callArgs.messages).toEqual([{ role: 'user', content: 'hello' }]);
  });

  test('extracts JSON from <extracted> tags in builder mode response', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Got it!\n\n<extracted>\n{"clientName":"Sarah","projectType":"web_app","services":null,"budget":null,"timeline":null,"description":"bakery website"}\n</extracted>' }],
      usage: { input_tokens: 100, output_tokens: 80 },
    });

    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'proposal for sarah bakery website' }],
        context: { mode: 'builder', documentType: 'proposal' },
      }),
    });
    const res = await POST(req);
    const body = await res.json();

    expect(body.message).toBe('Got it!');
    expect(body.extracted.clientName).toBe('Sarah');
    expect(body.extracted.projectType).toBe('web_app');
  });

  test('detects generate action from extracted JSON', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: 'Building it now!\n\n<extracted>\n{"clientName":"Sarah","projectType":"web_app","services":["website"],"budget":"5k_15k","timeline":"1_3_months","description":"bakery website","action":"generate"}\n</extracted>' }],
      usage: { input_tokens: 100, output_tokens: 80 },
    });

    const req = new NextRequest('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'build it' }],
        context: { mode: 'builder', documentType: 'proposal' },
      }),
    });
    const res = await POST(req);
    const body = await res.json();

    expect(body.action).toBe('generate');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run __tests__/unit/api/chat.test.ts`
Expected: FAIL — module not found

**Step 3: Write minimal implementation**

```typescript
// app/api/chat/route.ts
import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { requireSession } from '@/lib/auth-helpers';
import { buildBootsSystemPrompt } from '@/lib/boots-system-prompt';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatContext {
  mode: 'builder' | 'support';
  documentType?: 'proposal' | 'contract' | null;
}

function parseExtracted(text: string): { cleanMessage: string; extracted: Record<string, unknown> | null; action: string | null } {
  const extractedMatch = text.match(/<extracted>\s*([\s\S]*?)\s*<\/extracted>/);

  if (!extractedMatch) {
    return { cleanMessage: text.trim(), extracted: null, action: null };
  }

  const cleanMessage = text.replace(/<extracted>[\s\S]*?<\/extracted>/, '').trim();

  try {
    const parsed = JSON.parse(extractedMatch[1]);
    const action = parsed.action || null;
    // Remove action from extracted so it's top-level only
    delete parsed.action;
    return { cleanMessage, extracted: parsed, action };
  } catch {
    return { cleanMessage, extracted: null, action: null };
  }
}

export async function POST(request: NextRequest) {
  // Rate limit
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'chat', RATE_LIMITS.chat ?? { windowMs: 60_000, maxRequests: 30 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const messages: ChatMessage[] = body.messages;
  const context: ChatContext = body.context || { mode: 'support', documentType: null };

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: 'Messages are required' }, { status: 400 });
  }

  const systemPrompt = buildBootsSystemPrompt({
    mode: context.mode,
    documentType: context.documentType || null,
  });

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 1024,
      system: systemPrompt,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });

    const rawText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    const { cleanMessage, extracted, action } = parseExtracted(rawText);

    return NextResponse.json({
      message: cleanMessage,
      extracted,
      action,
      mode: context.mode,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Chat failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run __tests__/unit/api/chat.test.ts`
Expected: PASS (6 tests)

**Step 5: Add `chat` to rate limit config if not present**

Check `lib/rate-limit.ts` for `RATE_LIMITS` — add a `chat` entry if missing:
```typescript
chat: { windowMs: 60_000, maxRequests: 30 },
```

**Step 6: Commit**

```bash
git add app/api/chat/route.ts __tests__/unit/api/chat.test.ts lib/rate-limit.ts
git commit -m "feat: add /api/chat route for Boots conversational AI"
```

---

## Task 4: BootsSummaryCard Component

The growing context card that shows extracted fields during builder mode.

**Files:**
- Create: `components/BootsSummaryCard.tsx`
- Test: `__tests__/components/boots-summary-card.test.tsx` (optional — this is pure presentational)

**Step 1: Write the component**

```typescript
// components/BootsSummaryCard.tsx
'use client';

import { Pencil } from 'lucide-react';

// Project type labels matching ProposalWizard
const PROJECT_TYPE_LABELS: Record<string, string> = {
  web_app: 'Web Application',
  mobile_app: 'Mobile App',
  ai_automation: 'AI & Automation',
  marketing: 'Marketing Campaign',
  consulting: 'Consulting',
  design: 'Design Project',
  other: 'Other',
};

const BUDGET_LABELS: Record<string, string> = {
  under_5k: 'Under $5K',
  '5k_15k': '$5K - $15K',
  '15k_50k': '$15K - $50K',
  over_50k: '$50K+',
};

const TIMELINE_LABELS: Record<string, string> = {
  under_1_month: 'Under 1 month',
  '1_3_months': '1 - 3 months',
  '3_6_months': '3 - 6 months',
  over_6_months: '6+ months',
};

export interface ExtractedData {
  clientName?: string | null;
  projectType?: string | null;
  services?: string[] | null;
  budget?: string | null;
  timeline?: string | null;
  description?: string | null;
  // Contract-specific
  providerName?: string | null;
  projectName?: string | null;
  scopeDescription?: string | null;
  deliverables?: string[] | null;
  paymentTerms?: string | null;
}

interface Props {
  extracted: ExtractedData;
  documentType: 'proposal' | 'contract';
  onEdit?: () => void;
}

export default function BootsSummaryCard({ extracted, documentType, onEdit }: Props) {
  // Only show if we have at least one field
  const hasData = Object.values(extracted).some((v) =>
    v !== null && v !== undefined && (typeof v !== 'string' || v.length > 0) && (!Array.isArray(v) || v.length > 0)
  );
  if (!hasData) return null;

  const fields: { label: string; value: string }[] = [];

  if (extracted.clientName) fields.push({ label: 'Client', value: extracted.clientName });

  if (documentType === 'proposal') {
    if (extracted.projectType) fields.push({ label: 'Type', value: PROJECT_TYPE_LABELS[extracted.projectType] || extracted.projectType });
    if (extracted.budget) fields.push({ label: 'Budget', value: BUDGET_LABELS[extracted.budget] || extracted.budget });
    if (extracted.timeline) fields.push({ label: 'Timeline', value: TIMELINE_LABELS[extracted.timeline] || extracted.timeline });
    if (extracted.services?.length) fields.push({ label: 'Services', value: extracted.services.join(', ') });
  } else {
    if (extracted.projectName) fields.push({ label: 'Project', value: extracted.projectName });
    if (extracted.paymentTerms) fields.push({ label: 'Payment', value: extracted.paymentTerms });
    if (extracted.timeline) fields.push({ label: 'Timeline', value: extracted.timeline });
    if (extracted.deliverables?.length) fields.push({ label: 'Deliverables', value: extracted.deliverables.join(', ') });
  }

  if (extracted.description) {
    const desc = extracted.description.length > 80 ? extracted.description.slice(0, 80) + '...' : extracted.description;
    fields.push({ label: 'Scope', value: desc });
  }

  return (
    <div className="bg-[var(--navy)]/5 border border-[var(--gold)]/20 rounded-xl p-4 mb-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold text-[var(--navy)]">
          Building Your {documentType === 'proposal' ? 'Proposal' : 'Contract'}
        </span>
        {onEdit && (
          <button onClick={onEdit} className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1">
            <Pencil size={12} /> Edit
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
        {fields.map((f) => (
          <div key={f.label} className="text-sm">
            <span className="text-gray-500">{f.label}:</span>{' '}
            <span className="text-gray-900 font-medium">{f.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add components/BootsSummaryCard.tsx
git commit -m "feat: add BootsSummaryCard component for builder mode"
```

---

## Task 5: BootsChatPanel Component

The main chat UI — message list, input bar, summary card, and Boots avatar.

**Files:**
- Create: `components/BootsChatPanel.tsx`

**Step 1: Write the component**

This is the largest component. Key behaviors:
- Displays message list with Boots avatar on assistant messages
- Shows `BootsSummaryCard` when in builder mode and extracted data exists
- Input bar with send button
- Calls `/api/chat` on send
- When `action === 'generate'` is returned, compiles extracted data into notes and calls `onGenerate` callback
- Loading state with typing indicator
- Quick action buttons for Upload PDF / Paste Notes (call callbacks from parent)

```typescript
// components/BootsChatPanel.tsx
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2, X, Upload, ClipboardList, Minimize2 } from 'lucide-react';
import Image from 'next/image';
import toast from 'react-hot-toast';
import BootsSummaryCard, { type ExtractedData } from './BootsSummaryCard';

const BOOTS_AVATAR = 'https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/builder3.jpg';

const PROJECT_TYPE_LABELS: Record<string, string> = {
  web_app: 'Web Application', mobile_app: 'Mobile App', ai_automation: 'AI & Automation',
  marketing: 'Marketing Campaign', consulting: 'Consulting', design: 'Design Project', other: 'Other',
};
const BUDGET_LABELS: Record<string, string> = {
  under_5k: 'Under $5K', '5k_15k': '$5K - $15K', '15k_50k': '$15K - $50K', over_50k: '$50K+',
};
const TIMELINE_LABELS: Record<string, string> = {
  under_1_month: 'Under 1 month', '1_3_months': '1 - 3 months', '3_6_months': '3 - 6 months', over_6_months: '6+ months',
};

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface Props {
  mode: 'builder' | 'support';
  documentType?: 'proposal' | 'contract' | null;
  onGenerate?: (compiledNotes: string, projectType: string) => void;
  onSwitchToUpload?: () => void;
  onSwitchToNotes?: () => void;
  onClose?: () => void;
  /** When true, panel is embedded inline (not a floating overlay) */
  inline?: boolean;
}

function compileNotesFromExtracted(extracted: ExtractedData, documentType: string): string {
  const lines: string[] = [];
  if (extracted.clientName) lines.push(`CLIENT: ${extracted.clientName}`);
  if (documentType === 'proposal') {
    if (extracted.projectType) lines.push(`PROJECT TYPE: ${PROJECT_TYPE_LABELS[extracted.projectType] || extracted.projectType}`);
    if (extracted.description) lines.push(`DESCRIPTION: ${extracted.description}`);
    if (extracted.services?.length) lines.push(`SERVICES: ${extracted.services.join(', ')}`);
    if (extracted.budget) lines.push(`BUDGET RANGE: ${BUDGET_LABELS[extracted.budget] || extracted.budget}`);
    if (extracted.timeline) lines.push(`TIMELINE: ${TIMELINE_LABELS[extracted.timeline] || extracted.timeline}`);
  } else {
    if (extracted.projectName) lines.push(`PROJECT: ${extracted.projectName}`);
    if (extracted.scopeDescription || extracted.description) lines.push(`SCOPE: ${extracted.scopeDescription || extracted.description}`);
    if (extracted.deliverables?.length) lines.push(`DELIVERABLES: ${extracted.deliverables.join(', ')}`);
    if (extracted.paymentTerms) lines.push(`PAYMENT TERMS: ${extracted.paymentTerms}`);
    if (extracted.timeline) lines.push(`TIMELINE: ${extracted.timeline}`);
  }
  return lines.join('\n');
}

export default function BootsChatPanel({ mode, documentType, onGenerate, onSwitchToUpload, onSwitchToNotes, onClose, inline }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedData>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Greeting on mount
  useEffect(() => {
    const greeting = mode === 'builder'
      ? `Hey! I'm Boots. Let's build ${documentType === 'contract' ? 'a contract' : 'a proposal'} together. Tell me about the project — or just drop in whatever details you have and I'll take it from there.`
      : "Hey! I'm Boots. How can I help you today? Ask me anything about proposals, contracts, or how to use the system.";
    setMessages([{ role: 'assistant', content: greeting }]);
  }, [mode, documentType]);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMessage: ChatMessage = { role: 'user', content: text };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages,
          context: { mode, documentType: documentType || null },
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Chat failed' }));
        toast.error(err.error || 'Something went wrong');
        setLoading(false);
        return;
      }

      const data = await res.json();

      setMessages((prev) => [...prev, { role: 'assistant', content: data.message }]);

      if (data.extracted) {
        setExtracted((prev) => {
          const merged = { ...prev };
          for (const [key, value] of Object.entries(data.extracted)) {
            if (value !== null && value !== undefined) {
              (merged as Record<string, unknown>)[key] = value;
            }
          }
          return merged;
        });
      }

      // Handle generate action
      if (data.action === 'generate' && onGenerate) {
        const finalExtracted = { ...extracted, ...(data.extracted || {}) };
        const notes = compileNotesFromExtracted(finalExtracted, documentType || 'proposal');
        const projectType = finalExtracted.projectType || 'other';
        onGenerate(notes, projectType);
      }
    } catch {
      toast.error('Failed to send message');
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, mode, documentType, extracted, onGenerate]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const containerClass = inline
    ? 'flex flex-col w-full max-w-2xl mx-auto'
    : 'flex flex-col w-full h-full';

  return (
    <div className={containerClass}>
      {/* Header (only in overlay mode) */}
      {!inline && onClose && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <Image src={BOOTS_AVATAR} alt="Boots" width={32} height={32} className="rounded-full" />
            <div>
              <span className="font-semibold text-sm text-gray-900">Boots</span>
              <span className="text-xs text-gray-500 ml-2">
                {mode === 'builder' ? `Building ${documentType || 'proposal'}` : 'Support'}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            {inline ? <Minimize2 size={18} /> : <X size={18} />}
          </button>
        </div>
      )}

      {/* Summary Card (builder mode only) */}
      {mode === 'builder' && (
        <div className="px-4 pt-3">
          <BootsSummaryCard extracted={extracted} documentType={documentType || 'proposal'} />
        </div>
      )}

      {/* Messages */}
      <div className={`flex-1 overflow-y-auto px-4 py-4 space-y-4 ${inline ? 'min-h-[300px] max-h-[500px]' : ''}`}>
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'assistant' && (
              <Image src={BOOTS_AVATAR} alt="Boots" width={36} height={36} className="rounded-full flex-shrink-0 mt-0.5" />
            )}
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[var(--navy)] text-white rounded-br-md'
                  : 'bg-gray-100 text-gray-900 rounded-bl-md'
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 justify-start">
            <Image src={BOOTS_AVATAR} alt="Boots" width={36} height={36} className="rounded-full flex-shrink-0 mt-0.5" />
            <div className="bg-gray-100 rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:0ms]" />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:150ms]" />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Actions (builder mode, at start) */}
      {mode === 'builder' && messages.length <= 1 && (onSwitchToUpload || onSwitchToNotes) && (
        <div className="px-4 pb-2 flex gap-2">
          {onSwitchToUpload && (
            <button
              onClick={onSwitchToUpload}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            >
              <Upload size={12} /> Upload PDF
            </button>
          )}
          {onSwitchToNotes && (
            <button
              onClick={onSwitchToNotes}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            >
              <ClipboardList size={12} /> Paste notes
            </button>
          )}
        </div>
      )}

      {/* Input */}
      <div className="px-4 py-3 border-t border-gray-200">
        <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-4 py-2 border border-gray-200 focus-within:border-[var(--gold)] focus-within:ring-1 focus-within:ring-[var(--gold)]/30 transition-all">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={mode === 'builder' ? 'Describe your project...' : 'Ask Boots anything...'}
            disabled={loading}
            className="flex-1 bg-transparent text-sm text-gray-900 placeholder-gray-400 outline-none"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || loading}
            className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--gold)] text-[var(--navy)] disabled:opacity-30 hover:bg-[var(--gold-dark)] transition-colors"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add components/BootsChatPanel.tsx
git commit -m "feat: add BootsChatPanel component with chat UI and builder logic"
```

---

## Task 6: BootsChatBubble Component

Persistent floating chat bubble that appears on every page.

**Files:**
- Create: `components/BootsChatBubble.tsx`

**Step 1: Write the component**

```typescript
// components/BootsChatBubble.tsx
'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import Image from 'next/image';
import BootsChatPanel from './BootsChatPanel';

const BOOTS_AVATAR = 'https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/builder3.jpg';

// Pages where the bubble should NOT appear (public pages, auth pages)
const HIDDEN_PATHS = ['/', '/login', '/signup', '/pricing', '/terms', '/privacy'];
// Pages where chat is embedded inline instead (handled by the editor itself)
const INLINE_PATHS = ['/proposals/new', '/contracts/new'];

function detectMode(pathname: string): { mode: 'builder' | 'support'; documentType: 'proposal' | 'contract' | null } {
  // On editor pages with existing docs, default to support
  if (pathname.startsWith('/proposals/') && pathname !== '/proposals/new') {
    return { mode: 'support', documentType: null };
  }
  if (pathname.startsWith('/contracts/') && pathname !== '/contracts/new') {
    return { mode: 'support', documentType: null };
  }
  return { mode: 'support', documentType: null };
}

export default function BootsChatBubble() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close panel on navigation
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Hide on public/auth pages and pages with inline chat
  if (HIDDEN_PATHS.includes(pathname) || INLINE_PATHS.includes(pathname)) {
    return null;
  }

  // Don't render on pages that start with public share paths
  if (pathname.startsWith('/p/') || pathname.startsWith('/c/') || pathname.startsWith('/r/')) {
    return null;
  }

  const { mode, documentType } = detectMode(pathname);

  return (
    <>
      {/* Chat Panel Overlay */}
      {open && (
        <div className="fixed bottom-20 right-4 z-50 w-[400px] h-[560px] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden">
          <BootsChatPanel
            mode={mode}
            documentType={documentType}
            onClose={() => setOpen(false)}
          />
        </div>
      )}

      {/* Floating Bubble */}
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-4 right-4 z-50 w-14 h-14 rounded-full shadow-lg border-2 border-[var(--gold)] overflow-hidden hover:scale-110 transition-transform bg-white"
        title={open ? 'Close Boots' : 'Chat with Boots'}
      >
        {open ? (
          <div className="w-full h-full flex items-center justify-center bg-gray-100">
            <X size={20} className="text-gray-600" />
          </div>
        ) : (
          <Image src={BOOTS_AVATAR} alt="Boots" width={56} height={56} className="object-cover" />
        )}
      </button>
    </>
  );
}
```

**Step 2: Commit**

```bash
git add components/BootsChatBubble.tsx
git commit -m "feat: add BootsChatBubble floating chat component"
```

---

## Task 7: Integrate into Root Layout

Add the chat bubble to `app/layout.tsx` so it appears on every page.

**Files:**
- Modify: `app/layout.tsx`

**Step 1: Add BootsChatBubble import and render**

In `app/layout.tsx`, add after the `<Toaster />`:
```typescript
import BootsChatBubble from '@/components/BootsChatBubble';
```

And in the body, after `<Toaster position="bottom-right" />`:
```tsx
<BootsChatBubble />
```

**Step 2: Run existing tests to verify no regressions**

Run: `npx vitest run`
Expected: All 385+ tests pass

**Step 3: Commit**

```bash
git add app/layout.tsx
git commit -m "feat: add Boots chat bubble to root layout"
```

---

## Task 8: Integrate Chat into ProposalEditor Hero

Replace the default `heroInputMode` from `'wizard'` to `'chat'` and add the chat panel as an input mode.

**Files:**
- Modify: `components/ProposalEditor.tsx`

**Step 1: Add 'chat' to heroInputMode type**

Change line ~120:
```typescript
// Before:
const [heroInputMode, setHeroInputMode] = useState<'none' | 'notes' | 'readme' | 'wizard'>('wizard');

// After:
const [heroInputMode, setHeroInputMode] = useState<'none' | 'notes' | 'readme' | 'wizard' | 'chat'>('chat');
```

**Step 2: Add import**

At top of file, add:
```typescript
import BootsChatPanel from './BootsChatPanel';
```

**Step 3: Add chat panel rendering in the hero section**

Before the existing `heroInputMode === 'wizard'` check (~line 1205-1206), add:
```tsx
heroInputMode === 'chat' ? (
  <div className="px-6 pt-8 pb-20 max-w-2xl mx-auto">
    <BootsChatPanel
      mode="builder"
      documentType="proposal"
      inline
      onGenerate={async (compiledNotes, projectType) => {
        setHeroInputMode('none');
        setNotes(compiledNotes);
        setGenerating(true);
        try {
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
      }}
      onSwitchToUpload={() => { setHeroInputMode('none'); fileInputRef.current?.click(); }}
      onSwitchToNotes={() => { setHeroInputMode('notes'); }}
    />
  </div>
) :
```

**Step 4: Add a "Chat with Boots" button in the secondary options grid (alongside Paste Notes, Wizard, etc.)**

In the secondary options grid (~line 1275), add a button to switch back to chat:
```tsx
<button
  onClick={() => setHeroInputMode('chat')}
  className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all ${
    heroInputMode === 'chat'
      ? 'border-[var(--gold)] bg-[var(--gold)]/5 text-[var(--gold)]'
      : 'border-gray-200 hover:border-gray-300 text-gray-600'
  }`}
>
  <MessageSquare size={20} />
  <span className="text-[10px] font-medium">Chat with Boots</span>
</button>
```

**Step 5: Run existing tests**

Run: `npx vitest run`
Expected: All tests pass

**Step 6: Commit**

```bash
git add components/ProposalEditor.tsx
git commit -m "feat: integrate Boots chat as default proposal creation mode"
```

---

## Task 9: Integrate Chat into ContractEditor Hero

Same pattern as ProposalEditor.

**Files:**
- Modify: `components/ContractEditor.tsx`

**Step 1: Add 'chat' to heroInputMode and change default**

```typescript
// Before:
const [heroInputMode, setHeroInputMode] = useState<'none' | 'notes'>('none');

// After:
const [heroInputMode, setHeroInputMode] = useState<'none' | 'notes' | 'chat'>('chat');
```

**Step 2: Add import**

```typescript
import BootsChatPanel from './BootsChatPanel';
```

**Step 3: Add chat panel in the hero section**

Before the existing hero content (~line 781), add the chat rendering:
```tsx
heroInputMode === 'chat' ? (
  <div className="px-6 pt-8 pb-20 max-w-2xl mx-auto">
    <BootsChatPanel
      mode="builder"
      documentType="contract"
      inline
      onGenerate={async (compiledNotes) => {
        setHeroInputMode('none');
        // Use existing contract generation flow
        setGenerating(true);
        try {
          const res = await fetch('/api/generate-contract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ notes: compiledNotes }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({ error: 'Generation failed' }));
            toast.error(err.error || 'Generation failed');
            return;
          }
          const { id } = await res.json();
          const { result, error } = await pollJobUntilDone(id);
          if (error) { toast.error(error); return; }
          if (result) {
            setData((prev) => ({ ...prev, ...(result as Partial<typeof prev>) }));
            setShowHero(false);
          }
        } finally {
          setGenerating(false);
        }
      }}
      onSwitchToNotes={() => { setHeroInputMode('notes'); }}
    />
  </div>
) :
```

**Step 4: Add "Chat with Boots" button in secondary options**

**Step 5: Run existing tests**

Run: `npx vitest run`
Expected: All tests pass

**Step 6: Commit**

```bash
git add components/ContractEditor.tsx
git commit -m "feat: integrate Boots chat as default contract creation mode"
```

---

## Task 10: Add Rate Limit for Chat + Final Verification

**Files:**
- Modify: `lib/rate-limit.ts` (add `chat` entry to `RATE_LIMITS` if not already done)
- Test: Run full test suite

**Step 1: Add chat rate limit**

In `lib/rate-limit.ts`, in the `RATE_LIMITS` object, add:
```typescript
chat: { windowMs: 60_000, maxRequests: 30 },
```

**Step 2: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass (385+ original tests + new tests)

**Step 3: Manual smoke test checklist**

- [ ] Visit `/proposals/new` — Boots chat panel appears as default
- [ ] Type a message — Boots responds conversationally
- [ ] Provide project details — Summary card appears and grows
- [ ] Say "generate" — Proposal generates via existing pipeline, editor opens
- [ ] Visit `/contracts/new` — Same chat experience for contracts
- [ ] Visit `/proposals` (list page) — Floating Boots bubble in bottom-right
- [ ] Click bubble — Support chat opens, Boots answers product questions
- [ ] Ask Boots something he can't solve — Boots offers email/phone escalation
- [ ] Visit `/` (landing page) — No chat bubble (public page)
- [ ] Visit `/login` — No chat bubble (auth page)

**Step 4: Final commit**

```bash
git add lib/rate-limit.ts
git commit -m "feat: add chat rate limit and complete Boots conversational AI"
```

---

## Summary

| Task | Description | New Files | Modified Files |
|------|-------------|-----------|----------------|
| 1 | Knowledge base | `lib/boots-knowledge.ts`, test | — |
| 2 | System prompt | `lib/boots-system-prompt.ts`, test | — |
| 3 | Chat API route | `app/api/chat/route.ts`, test | `lib/rate-limit.ts` |
| 4 | Summary card | `components/BootsSummaryCard.tsx` | — |
| 5 | Chat panel | `components/BootsChatPanel.tsx` | — |
| 6 | Chat bubble | `components/BootsChatBubble.tsx` | — |
| 7 | Root layout | — | `app/layout.tsx` |
| 8 | Proposal integration | — | `components/ProposalEditor.tsx` |
| 9 | Contract integration | — | `components/ContractEditor.tsx` |
| 10 | Rate limit + verify | — | `lib/rate-limit.ts` |

**Total: 6 new files created, 4 existing files modified, 0 database changes, 0 worker changes.**
