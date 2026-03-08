# Conversational Landing Page — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the static marketing landing page with a split-screen conversational experience — left panel shows AI orchestration demos, right panel is Boots chat in sales mode. No auth required. Visitors experience the product before signing up.

**Architecture:** New `sales` chat mode with a public API endpoint (`/api/public/chat`). Split-screen layout component wraps an enhanced orchestration demo (left) and a sales-mode chat panel (right). Pre-signup data stored in localStorage, hydrated into onboarding after signup. Website scanning via a lightweight public endpoint.

**Tech Stack:** Next.js App Router, Anthropic Claude API, existing BootsChatPanel patterns, existing LandingDemoOrchestration patterns, localStorage for pre-signup state.

**Design doc:** `docs/plans/2026-03-07-conversational-landing-page-design.md`

---

## Task 1: Sales System Prompt

Build the system prompt that powers the sales chat mode. This is the brain — everything else depends on it.

**Files:**
- Modify: `lib/boots-system-prompt.ts:1-210` — add `sales` mode to `BootsPromptContext` and `buildBootsSystemPrompt`
- Modify: `lib/boots-knowledge.ts:1-64` — add enterprise/competitive positioning knowledge

**Step 1: Update the BootsPromptContext type**

In `lib/boots-system-prompt.ts:3`, change the mode union:

```typescript
export interface BootsPromptContext {
  mode: 'builder' | 'support' | 'onboarding' | 'sales';
  documentType: 'proposal' | 'contract' | null;
  userName?: string;
  visitorUrl?: string;
  extractedProfile?: Record<string, unknown>;
}
```

**Step 2: Add the sales mode prompt block**

In `lib/boots-system-prompt.ts`, before the `// Support mode` comment (line 197), add a new `if (ctx.mode === 'sales')` block:

```typescript
if (ctx.mode === 'sales') {
  const profileContext = ctx.extractedProfile
    ? `\n\nYou have already extracted this visitor's business profile from their website:\n${JSON.stringify(ctx.extractedProfile, null, 2)}\nUse this to personalize the conversation. Reference their specific services, industry, and differentiators naturally.`
    : '';

  return `You are Boots, the AI assistant for Boots On The Ground AI. You're on the public landing page talking to a potential customer who has NOT signed up yet.

Personality: Confident, direct, knowledgeable. You're not a salesperson — you're a product expert who knows exactly what this platform does because you ARE the platform. You speak with the authority of someone who was built by a founder with 25 years of enterprise AI experience.

Response Rules:
1. Be concise (1-3 sentences per message).
2. Do NOT use markdown bolding (**text**) or italics (*text*). Use plain text.
3. Never use markdown headers.
4. Ask exactly ONE question at a time.
5. Lead with value, not features. Show, don't tell.
6. Use emotional intelligence — personalize based on what you learn about the visitor.

MODE: Sales — you are the landing page. Your job is to show visitors what Boots can do, answer their questions, and get them to sign up.

CONVERSATION FLOW:
You don't have to follow this rigidly — adapt to what the visitor asks. But this is your default flow if they engage:

1. GREETING: Start with exactly:
"Hey! I'm Boots. I build proposals, contracts, and client intelligence for small businesses in about 60 seconds. Want to see something cool? Drop your website URL and I'll show you what I can do."

2. WEBSITE SCAN: When they give you a URL, say something like:
"Give me 30 seconds..."
Then emit: <demo>onboarding</demo>
When you receive their extracted profile, react to it specifically:
"Nice — I see you're a [industry] business offering [services]. I picked up on your [tone] communication style and your differentiator: [differentiator]. That took me 28 seconds. No forms. No setup wizard."

3. PROPOSAL PREVIEW: After the wow moment, offer:
"Want to see what a proposal looks like? Give me a few sentences about a project — real or made up."
When they provide notes, say: "Watch the left panel..."
Then emit: <demo>proposal</demo>
After the demo plays: "Four AI agents just researched, strategized, wrote, and reviewed a proposal. That's not a template — that's a system that gets smarter every time you use it."

4. ENTERPRISE STORY: When they seem impressed or ask "how is this different?":
"Most AI tools wrap a single API call and charge you for it. Boots runs four specialized agents in a pipeline. But here's what really sets us apart — the infrastructure underneath."
Then emit: <demo>enterprise</demo>
"Every AI action is logged. You have a 3-level kill switch. Your data is isolated at the database level — it's not architecturally possible for another business to see your stuff. This is the same caliber of infrastructure that Fortune 500 companies pay millions for."

5. FOUNDER STORY: When they ask who built this or why it exists:
"Boots was built by Damara — she spent 25 years in enterprise AI. Built the AI hiring system for 14,000 McDonald's restaurants. She built Boots because small businesses deserve the same systems, without the six-figure contracts."

6. PRICING: When they ask about pricing:
"Free tier: 3 AI proposals a month, no credit card. Starter: $29/month for unlimited AI, 5 team members, and your AI Brain that gets smarter over time. There's also Professional and Enterprise tiers."
Then emit pricing cards:
<cards>
[
  {"icon":"zap","label":"Start Free","value":"signup_free","color":"gold"},
  {"icon":"dollar","label":"See All Plans","value":"see_pricing","color":"blue"}
]
</cards>

7. CLOSER: When they seem ready:
"Everything I just learned about your business? It's saved. Sign up and your profile is already loaded — you skip the setup entirely. You'll be sending real proposals in 60 seconds."
Then emit:
<cards>
[
  {"icon":"rocket","label":"Start Free — No Credit Card","value":"signup","color":"gold"}
]
</cards>

HANDLING QUESTIONS:
- About features: Answer from product knowledge, then tie back to the demo flow
- About competitors: Use competitive positioning (see below)
- About security: Emphasize data isolation, audit logs, kill switch, roles
- About the AI: Explain the 4-agent pipeline (researcher, strategist, writer, reviewer)
- Off-topic: Gently redirect — "Great question! But first, have you seen what I can do with just your website URL?"

ACTIONS:
- When visitor provides a URL for scanning, emit: <extracted>{"action":"scan_url","url":"the-url"}</extracted>
- When visitor clicks "signup" or "signup_free" card: emit: <extracted>{"action":"route","destination":"/signup"}</extracted>
- When visitor clicks "see_pricing" card: emit: <extracted>{"action":"route","destination":"/pricing"}</extracted>
- To trigger left panel demos, emit: <demo>onboarding</demo> or <demo>proposal</demo> or <demo>enterprise</demo>

COMPETITIVE POSITIONING:
- vs PandaDoc: "PandaDoc charges per user and gates features behind enterprise contracts. Boots is $29/month flat with the same capabilities."
- vs LawDepot: "LawDepot gives you a form. Boots gives you four AI agents that research, strategize, write, and review."
- vs ChatGPT wrappers: "Generic AI gives you a text box. Boots gives you a system — four agents, a learning brain, and enterprise governance."
- vs AI agencies: "Most agencies charge $15K for a custom solution. Boots is live today, $29/month, and gets smarter every time you use it."
- The universal line: "Built by someone who's done it at scale. Priced for someone who hasn't."
${profileContext}

## Product Knowledge
${knowledge}`;
}
```

**Step 3: Add enterprise knowledge to boots-knowledge.ts**

In `lib/boots-knowledge.ts`, before the final backtick (line 63), add:

```
## Enterprise Infrastructure (Built Into Every Plan)
- Data Isolation: Multi-tenant architecture with row-level security. Each business's data is completely isolated at the database level.
- AI Kill Switch: 3 levels of control — global, per-organization, per-job. Instantly stop AI generation.
- Audit Logging: Every AI action, auth event, and generation is logged with timestamps.
- Role-Based Access: Owner, admin, member, viewer — granular permissions that match how businesses work.
- AI Brain: Per-organization learning. Every proposal generated improves the next one via org_brain and client_intelligence.

## Founder
Damara Carlentine — 25 years in enterprise AI and conversational technology. Built the AI hiring system (McHire) deployed across 14,000 McDonald's restaurants globally. Built Boots because small businesses deserve the same infrastructure Fortune 500 companies use, without the six-figure contracts.

## Why Boots Is Different
Most AI tools wrap a single API call. Boots runs a multi-agent pipeline: Researcher gathers context, Strategist plans the approach, Writer crafts every section, Reviewer checks quality. The AI Brain gets smarter per-organization over time. Plus enterprise-grade governance (kill switches, audit logs, data isolation) that no competitor at this price point offers.
```

**Step 4: Run typecheck**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`
Expected: No errors related to changed files (existing errors may appear elsewhere)

**Step 5: Commit**

```bash
git add lib/boots-system-prompt.ts lib/boots-knowledge.ts
git commit -m "feat: add sales mode system prompt and enterprise knowledge for conversational landing page"
```

---

## Task 2: Public Chat API Endpoint

Create the unauthenticated chat endpoint for landing page visitors.

**Files:**
- Create: `app/api/public/chat/route.ts`
- Modify: `lib/rate-limit.ts:148-161` — add `salesChat` rate limit preset

**Step 1: Add rate limit preset**

In `lib/rate-limit.ts:160`, before the closing `} as const;`, add:

```typescript
  /** Public sales chat: 10 requests per minute per IP (no auth, strict) */
  salesChat: { max: 10, windowSeconds: 60 },
```

**Step 2: Create the public chat endpoint**

Create `app/api/public/chat/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { buildBootsSystemPrompt } from '@/lib/boots-system-prompt';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { parseJsonBody } from '@/lib/api-helpers';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface SalesChatBody {
  messages?: ChatMessage[];
  extractedProfile?: Record<string, unknown>;
}

interface ParsedResponse {
  cleanMessage: string;
  extracted: Record<string, unknown> | null;
  action: string | null;
  cards: Array<{ icon: string; label: string; value: string; color?: string }> | null;
  demoTrigger: string | null;
}

function parseSalesResponse(text: string): ParsedResponse {
  const extractedMatch = text.match(/<extracted>\s*([\s\S]*?)\s*<\/extracted>/);
  const cardsMatch = text.match(/<cards>\s*([\s\S]*?)\s*<\/cards>/);
  const demoMatch = text.match(/<demo>\s*([\s\S]*?)\s*<\/demo>/);

  const cleanMessage = text
    .replace(/<extracted>[\s\S]*?<\/extracted>/g, '')
    .replace(/<cards>[\s\S]*?<\/cards>/g, '')
    .replace(/<demo>[\s\S]*?<\/demo>/g, '')
    .trim();

  let extracted: Record<string, unknown> | null = null;
  let action: string | null = null;
  let cards: ParsedResponse['cards'] = null;
  let demoTrigger: string | null = null;

  if (extractedMatch) {
    try {
      const parsed = JSON.parse(extractedMatch[1]);
      action = parsed.action || null;
      delete parsed.action;
      extracted = Object.keys(parsed).length > 0 ? parsed : null;
    } catch { /* ignore parse errors */ }
  }

  if (cardsMatch) {
    try {
      cards = JSON.parse(cardsMatch[1]);
    } catch { /* ignore parse errors */ }
  }

  if (demoMatch) {
    demoTrigger = demoMatch[1].trim();
  }

  return { cleanMessage, extracted, action, cards, demoTrigger };
}

export async function POST(request: NextRequest) {
  // Aggressive rate limiting — no auth on this endpoint
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'sales-chat', RATE_LIMITS.salesChat);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const body = await parseJsonBody<SalesChatBody>(request);
  if (body instanceof Response) return body;

  const messages: ChatMessage[] = body.messages ?? [];
  if (!Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: 'Messages are required' }, { status: 400 });
  }

  // Cap conversation length to prevent abuse
  const trimmedMessages = messages.slice(-20);

  const systemPrompt = buildBootsSystemPrompt({
    mode: 'sales',
    documentType: null,
    extractedProfile: body.extractedProfile,
  });

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 1024,
      system: systemPrompt,
      messages: trimmedMessages.map((m) => ({ role: m.role, content: m.content })),
    });

    const rawText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    const { cleanMessage, extracted, action, cards, demoTrigger } = parseSalesResponse(rawText);

    return NextResponse.json({
      message: cleanMessage,
      extracted,
      action,
      cards,
      demoTrigger,
    });
  } catch (err) {
    console.error('[Public Chat Error]', err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: 'Chat failed. Please try again.' }, { status: 500 });
  }
}
```

**Step 3: Run typecheck**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`
Expected: No errors related to new file

**Step 4: Commit**

```bash
git add app/api/public/chat/route.ts lib/rate-limit.ts
git commit -m "feat: add public chat API endpoint for sales mode landing page"
```

---

## Task 3: Public Website Scanner Endpoint

Create a lightweight public endpoint that scans a visitor's website URL and extracts business profile data.

**Files:**
- Create: `app/api/public/scan-website/route.ts`

**Step 1: Create the scan endpoint**

Create `app/api/public/scan-website/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { parseJsonBody } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'scan-website', RATE_LIMITS.salesChat);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const body = await parseJsonBody<{ url?: string }>(request);
  if (body instanceof Response) return body;

  const url = body.url?.trim();
  if (!url) {
    return NextResponse.json({ error: 'URL is required' }, { status: 400 });
  }

  // Basic URL validation
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
  } catch {
    return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
  }

  // Block private/internal URLs (SSRF prevention)
  const hostname = parsedUrl.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('10.') ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('172.') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
  }

  try {
    // Fetch the website content
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(parsedUrl.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'BootsAI-Scanner/1.0 (https://agentboots.ai)',
        'Accept': 'text/html',
      },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json({ error: 'Could not reach that website' }, { status: 422 });
    }

    const html = await res.text();
    // Limit content size to avoid huge prompts
    const truncated = html.slice(0, 15000);

    // Use Claude to extract business profile
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 512,
      system: `You are a business profile extractor. Given a website's HTML content, extract the business profile as JSON. Be concise and accurate. Only include fields you can confidently determine from the content.`,
      messages: [{
        role: 'user',
        content: `Extract the business profile from this website content. Return ONLY a JSON object with these fields (use null for unknown):

{
  "companyName": string | null,
  "industry": string | null,
  "services": string[] | null,
  "tone": "professional" | "friendly" | "bold" | "technical" | "warm" | null,
  "differentiator": string | null,
  "location": string | null
}

Website URL: ${parsedUrl.toString()}
Website content:
${truncated}`,
      }],
    });

    const rawText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    // Parse JSON from response
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: 'Could not extract profile' }, { status: 422 });
    }

    const profile = JSON.parse(jsonMatch[0]);
    return NextResponse.json({ profile });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return NextResponse.json({ error: 'Website took too long to respond' }, { status: 422 });
    }
    console.error('[Scan Error]', err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: 'Could not scan website' }, { status: 500 });
  }
}
```

**Step 2: Run typecheck**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`
Expected: No errors

**Step 3: Commit**

```bash
git add app/api/public/scan-website/route.ts
git commit -m "feat: add public website scanner endpoint for landing page onboarding demo"
```

---

## Task 4: Enhanced Demo Orchestrator Component

Replace/extend the orchestration demo with a component that supports multiple demo sequences triggered from the chat.

**Files:**
- Create: `components/landing/DemoOrchestrator.tsx`

**Step 1: Create the component**

Create `components/landing/DemoOrchestrator.tsx`:

```typescript
'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

interface AgentStep {
  agent: string;
  color: string;
  messages: string[];
}

type DemoType = 'idle' | 'onboarding' | 'proposal' | 'enterprise';

const DEMOS: Record<Exclude<DemoType, 'idle'>, AgentStep[]> = {
  onboarding: [
    {
      agent: 'Researcher',
      color: '#60A5FA',
      messages: [
        'Scanning website...',
        'Reading page content...',
        'Found 4 services',
        'Analyzing tone of voice...',
      ],
    },
    {
      agent: 'Strategist',
      color: '#A78BFA',
      messages: [
        'Mapping service categories...',
        'Identifying differentiators...',
        'Industry classification: complete',
      ],
    },
    {
      agent: 'Writer',
      color: '#34D399',
      messages: [
        'Composing business profile...',
        'Formatting service descriptions...',
      ],
    },
    {
      agent: 'Reviewer',
      color: '#F7B844',
      messages: [
        'Verifying extracted data...',
        'Profile verified.',
      ],
    },
  ],
  proposal: [
    {
      agent: 'Researcher',
      color: '#60A5FA',
      messages: [
        'Analyzing client background...',
        'Pulling industry benchmarks...',
        'Context gathered.',
      ],
    },
    {
      agent: 'Strategist',
      color: '#A78BFA',
      messages: [
        'Mapping value propositions...',
        'Pricing model selected.',
      ],
    },
    {
      agent: 'Writer',
      color: '#34D399',
      messages: [
        'Drafting executive summary...',
        'Writing scope of work...',
        'Building timeline & pricing...',
        'First draft complete.',
      ],
    },
    {
      agent: 'Reviewer',
      color: '#F7B844',
      messages: [
        'Checking consistency...',
        'Polishing language...',
        'Proposal approved.',
      ],
    },
  ],
  enterprise: [
    {
      agent: 'System',
      color: '#60A5FA',
      messages: [
        'Kill switch check: Active',
        'Org isolation verified: tenant_abc',
        'Role check: owner → full access',
      ],
    },
    {
      agent: 'Audit',
      color: '#A78BFA',
      messages: [
        'Proposal generation logged',
        'Token usage recorded: 2,847 tokens',
        'Cost tracked: $0.12',
      ],
    },
    {
      agent: 'System',
      color: '#34D399',
      messages: [
        'All governance checks passed',
      ],
    },
  ],
};

const COMPLETION_MESSAGES: Record<Exclude<DemoType, 'idle'>, string> = {
  onboarding: 'Business profile ready — 28 seconds',
  proposal: 'Proposal ready — 47 seconds',
  enterprise: 'Enterprise-grade controls active',
};

interface Props {
  activeDemo: DemoType;
  onDemoComplete?: () => void;
}

export default function DemoOrchestrator({ activeDemo, onDemoComplete }: Props) {
  const [visibleCount, setVisibleCount] = useState(0);
  const [complete, setComplete] = useState(false);
  const [currentDemo, setCurrentDemo] = useState<DemoType>('idle');
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset when demo changes
  useEffect(() => {
    if (activeDemo !== 'idle' && activeDemo !== currentDemo) {
      setCurrentDemo(activeDemo);
      setVisibleCount(0);
      setComplete(false);
    }
  }, [activeDemo, currentDemo]);

  const pipeline = currentDemo !== 'idle' ? DEMOS[currentDemo] : [];
  const allMessages = pipeline.flatMap((step) =>
    step.messages.map((msg) => ({ agent: step.agent, color: step.color, text: msg }))
  );

  // Step through messages
  useEffect(() => {
    if (currentDemo === 'idle') return;
    if (visibleCount >= allMessages.length) {
      const t = setTimeout(() => {
        setComplete(true);
        onDemoComplete?.();
      }, 800);
      return () => clearTimeout(t);
    }
    const t = setTimeout(
      () => setVisibleCount((c) => c + 1),
      500 + Math.random() * 400
    );
    return () => clearTimeout(t);
  }, [currentDemo, visibleCount, allMessages.length, onDemoComplete]);

  // Auto-scroll to bottom
  useEffect(() => {
    containerRef.current?.scrollTo({ top: containerRef.current.scrollHeight, behavior: 'smooth' });
  }, [visibleCount, complete]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/60" />
          </div>
          <span className="text-xs text-gray-400 font-mono">boots-orchestrator</span>
        </div>
        {currentDemo !== 'idle' && (
          <span className="text-xs text-gray-400 uppercase tracking-wider font-semibold">
            {currentDemo === 'onboarding' ? 'Magic Onboarding' : currentDemo === 'proposal' ? 'Proposal Generation' : 'Enterprise Controls'}
          </span>
        )}
      </div>

      {/* Agent pipeline indicator */}
      {pipeline.length > 0 && (
        <div className="flex items-center gap-1 px-6 py-2 border-b border-gray-100">
          {pipeline.map((step, i) => {
            const stepMsgs = pipeline.slice(0, i).flatMap((s) => s.messages);
            const isActive = visibleCount > stepMsgs.length && visibleCount <= stepMsgs.length + step.messages.length;
            const isDone = visibleCount > stepMsgs.length + step.messages.length;
            return (
              <div key={`${step.agent}-${i}`} className="flex items-center gap-1">
                {i > 0 && <div className="w-4 h-px bg-gray-200" />}
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full transition-all duration-300"
                  style={{
                    background: isActive ? `${step.color}15` : isDone ? `${step.color}10` : 'transparent',
                    color: isActive ? step.color : isDone ? `${step.color}99` : 'rgba(0,0,0,0.2)',
                    border: isActive ? `1px solid ${step.color}40` : '1px solid transparent',
                  }}
                >
                  {step.agent}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Messages feed */}
      <div ref={containerRef} className="flex-1 overflow-y-auto p-6 font-mono text-sm">
        {currentDemo === 'idle' ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="text-6xl mb-4 text-gray-200 font-extrabold">B.</div>
              <p className="text-gray-400 text-xs uppercase tracking-wider">Waiting for Boots...</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {allMessages.slice(0, visibleCount).map((msg, i) => (
              <div key={i} className="flex items-start gap-2 animate-fade-in-up">
                <span className="shrink-0 mt-0.5" style={{ color: msg.color }}>
                  &#8250;
                </span>
                <span className="text-gray-600">
                  <span className="font-bold" style={{ color: msg.color }}>
                    [{msg.agent}]
                  </span>{' '}
                  {msg.text}
                </span>
              </div>
            ))}
            {complete && (
              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-200 animate-fade-in-up">
                <span className="text-emerald-500">&#10003;</span>
                <span className="text-emerald-600 font-bold">
                  {COMPLETION_MESSAGES[currentDemo]}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
```

**Step 2: Run typecheck**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`
Expected: No errors

**Step 3: Commit**

```bash
git add components/landing/DemoOrchestrator.tsx
git commit -m "feat: add multi-sequence DemoOrchestrator component for landing page"
```

---

## Task 5: Sales Chat Panel Component

Create the landing page chat panel — a variant of BootsChatPanel for sales mode (no auth, public endpoint, demo triggers).

**Files:**
- Create: `components/landing/SalesChat.tsx`

**Step 1: Create the component**

Create `components/landing/SalesChat.tsx`:

```typescript
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2 } from 'lucide-react';
import BootsChatCards, { type ChatCard } from '../BootsChatCards';
import { BootsAvatarMark } from '../BootsLogo';

type DemoType = 'idle' | 'onboarding' | 'proposal' | 'enterprise';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  cards?: ChatCard[];
  cardSelection?: string;
}

interface Props {
  onDemoTrigger: (demo: DemoType) => void;
}

const GREETING = "Hey! I'm Boots. I build proposals, contracts, and client intelligence for small businesses in about 60 seconds. Want to see something cool? Drop your website URL and I'll show you what I can do.";

export default function SalesChat({ onDemoTrigger }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', content: GREETING },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [extractedProfile, setExtractedProfile] = useState<Record<string, unknown> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!loading) inputRef.current?.focus();
  }, [loading]);

  // Save profile to localStorage for post-signup hydration
  useEffect(() => {
    if (extractedProfile) {
      try {
        localStorage.setItem('boots_presignup_profile', JSON.stringify(extractedProfile));
      } catch { /* ignore storage errors */ }
    }
  }, [extractedProfile]);

  const sendMessage = useCallback(async (overrideText?: string) => {
    const text = overrideText || input.trim();
    if (!text || loading) return;

    const userMessage: ChatMessage = { role: 'user', content: text };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    if (!overrideText) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/public/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages.map((m) => ({ role: m.role, content: m.content })),
          extractedProfile,
        }),
      });

      if (!res.ok) {
        if (res.status === 429) {
          setMessages((prev) => [...prev, {
            role: 'assistant',
            content: "I'm getting a lot of visitors right now! Give me a moment and try again.",
          }]);
          return;
        }
        setMessages((prev) => [...prev, {
          role: 'assistant',
          content: "Something went wrong on my end. Try again?",
        }]);
        return;
      }

      const data = await res.json();
      const assistantMsg: ChatMessage = { role: 'assistant', content: data.message };
      if (data.cards) assistantMsg.cards = data.cards;
      setMessages((prev) => [...prev, assistantMsg]);

      // Handle demo triggers
      if (data.demoTrigger) {
        onDemoTrigger(data.demoTrigger as DemoType);
      }

      // Handle actions
      if (data.action === 'scan_url' && data.extracted?.url) {
        // Trigger website scan
        scanWebsite(data.extracted.url as string);
      }
      if (data.action === 'route' && data.extracted?.destination) {
        window.location.href = data.extracted.destination as string;
      }

      // Store extracted profile data
      if (data.extracted && !data.action) {
        setExtractedProfile((prev) => ({ ...prev, ...data.extracted }));
      }
    } catch {
      setMessages((prev) => [...prev, {
        role: 'assistant',
        content: "Connection hiccup. Try again?",
      }]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, extractedProfile, onDemoTrigger]);

  async function scanWebsite(url: string) {
    onDemoTrigger('onboarding');

    try {
      const res = await fetch('/api/public/scan-website', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      if (!res.ok) {
        setMessages((prev) => [...prev, {
          role: 'assistant',
          content: "Hmm, I couldn't reach that website. Double-check the URL and try again?",
        }]);
        return;
      }

      const data = await res.json();
      if (data.profile) {
        setExtractedProfile(data.profile);
        // Send the profile back to chat so Boots can react to it
        const profileSummary = formatProfile(data.profile);
        // Add as a system-like message that triggers Boots' reaction
        const profileMessages = [...messages,
          { role: 'user' as const, content: `Here's my website: ${url}` },
          { role: 'user' as const, content: `[SYSTEM: Website scan complete. Profile extracted: ${profileSummary}]` },
        ];
        setLoading(true);

        const chatRes = await fetch('/api/public/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: profileMessages.map((m) => ({ role: m.role, content: m.content })),
            extractedProfile: data.profile,
          }),
        });

        if (chatRes.ok) {
          const chatData = await chatRes.json();
          setMessages((prev) => [...prev, {
            role: 'assistant',
            content: chatData.message,
            cards: chatData.cards,
          }]);
          if (chatData.demoTrigger) onDemoTrigger(chatData.demoTrigger as DemoType);
        }
      }
    } catch {
      setMessages((prev) => [...prev, {
        role: 'assistant',
        content: "Had trouble scanning that site. Want to try a different URL?",
      }]);
    } finally {
      setLoading(false);
    }
  }

  function formatProfile(profile: Record<string, unknown>): string {
    const parts: string[] = [];
    if (profile.companyName) parts.push(`Company: ${profile.companyName}`);
    if (profile.industry) parts.push(`Industry: ${profile.industry}`);
    if (profile.services) parts.push(`Services: ${(profile.services as string[]).join(', ')}`);
    if (profile.tone) parts.push(`Tone: ${profile.tone}`);
    if (profile.differentiator) parts.push(`Differentiator: ${profile.differentiator}`);
    if (profile.location) parts.push(`Location: ${profile.location}`);
    return parts.join('. ');
  }

  function handleCardSelect(msgIndex: number, value: string) {
    setMessages((prev) => prev.map((msg, i) => {
      if (i === msgIndex && msg.cards) return { ...msg, cardSelection: value };
      return msg;
    }));
    const msg = messages[msgIndex];
    const card = msg?.cards?.find((c) => c.value === value);

    // Handle routing cards directly
    if (value === 'signup' || value === 'signup_free') {
      window.location.href = '/signup';
      return;
    }
    if (value === 'see_pricing') {
      window.location.href = '/pricing';
      return;
    }

    const label = card?.label || value;
    sendMessage(label);
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-white/10">
        <BootsAvatarMark size={36} />
        <div>
          <span className="font-semibold text-sm text-white">Boots</span>
          <span className="text-xs text-white/40 ml-2">AI Business Operations</span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i}>
            <div className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'assistant' && <BootsAvatarMark size={32} />}
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[var(--gold)] text-[var(--navy)] rounded-br-md font-medium'
                    : 'bg-white/10 text-white rounded-bl-md'
                }`}
              >
                {msg.content}
              </div>
            </div>
            {msg.role === 'assistant' && msg.cards && (
              <div className="ml-11 mt-3 mb-2">
                <BootsChatCards
                  cards={msg.cards}
                  columns={msg.cards.length <= 2 ? 2 : 3}
                  onSelect={(value) => handleCardSelect(i, value)}
                  selected={msg.cardSelection}
                  disabled={!!msg.cardSelection}
                />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 justify-start">
            <BootsAvatarMark size={32} />
            <div className="rounded-2xl rounded-bl-md px-4 py-3 bg-white/10">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 rounded-full bg-white/40 animate-bounce [animation-delay:0ms]" />
                <div className="w-2 h-2 rounded-full bg-white/40 animate-bounce [animation-delay:150ms]" />
                <div className="w-2 h-2 rounded-full bg-white/40 animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="px-6 py-4">
        <div className="flex items-center gap-2 rounded-xl px-4 py-2 border bg-white/5 border-white/15 focus-within:border-[var(--gold)] focus-within:ring-1 focus-within:ring-[var(--gold)]/30 transition-all">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask me anything or paste your website URL..."
            disabled={loading}
            className="flex-1 bg-transparent text-sm text-white placeholder-white/30 outline-none"
          />
          <button
            onClick={() => sendMessage()}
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

**Step 2: Run typecheck**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`
Expected: No errors

**Step 3: Commit**

```bash
git add components/landing/SalesChat.tsx
git commit -m "feat: add SalesChat component for conversational landing page"
```

---

## Task 6: Split-Screen Landing Page

Rewrite the landing page as a split-screen layout: left panel (demo orchestrator), right panel (sales chat). Minimal static section below the fold.

**Files:**
- Modify: `app/(public)/page.tsx` — complete rewrite

**Step 1: Rewrite the landing page**

Replace the entire contents of `app/(public)/page.tsx`:

```typescript
'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase';
import Link from 'next/link';
import BootsLogo from '@/components/BootsLogo';
import ScrollReveal from '@/components/landing/ScrollReveal';
import DemoOrchestrator from '@/components/landing/DemoOrchestrator';
import SalesChat from '@/components/landing/SalesChat';

type DemoType = 'idle' | 'onboarding' | 'proposal' | 'enterprise';

// ─── Stat counter that animates on scroll ───────────────────────
function AnimatedStat({ value, label }: { value: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.unobserve(el); } },
      { threshold: 0.3 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref} className={`text-center transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
      <div className="text-3xl md:text-4xl font-extrabold text-[var(--gold)]">{value}</div>
      <div className="text-xs text-white/50 mt-1 uppercase tracking-wider font-semibold">{label}</div>
    </div>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [activeDemo, setActiveDemo] = useState<DemoType>('idle');
  const [mobileView, setMobileView] = useState<'chat' | 'demo'>('chat');

  useEffect(() => {
    const supabase = createBrowserClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        router.replace('/proposals');
      } else {
        setChecked(true);
      }
    });
  }, [router]);

  if (!checked) return null;

  return (
    <>
      {/* ═══ SPLIT-SCREEN HERO ═══ */}
      <section className="h-screen flex flex-col lg:flex-row">
        {/* Left Panel — Demo Orchestrator (hidden on mobile by default) */}
        <div className={`${mobileView === 'demo' ? 'flex' : 'hidden'} lg:flex lg:w-1/2 h-full bg-white flex-col`}>
          <DemoOrchestrator
            activeDemo={activeDemo}
            onDemoComplete={() => {}}
          />
        </div>

        {/* Right Panel — Sales Chat */}
        <div className={`${mobileView === 'chat' ? 'flex' : 'hidden'} lg:flex lg:w-1/2 h-full bg-[var(--navy)] flex-col`}>
          <SalesChat
            onDemoTrigger={(demo) => setActiveDemo(demo)}
          />
        </div>

        {/* Mobile toggle */}
        <div className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
          <div className="flex items-center bg-[var(--navy)] border border-white/20 rounded-full p-1 shadow-xl">
            <button
              onClick={() => setMobileView('chat')}
              className={`px-4 py-2 text-xs font-bold rounded-full transition-all ${
                mobileView === 'chat'
                  ? 'bg-[var(--gold)] text-[var(--navy)]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              Chat with Boots
            </button>
            <button
              onClick={() => setMobileView('demo')}
              className={`px-4 py-2 text-xs font-bold rounded-full transition-all ${
                mobileView === 'demo'
                  ? 'bg-[var(--gold)] text-[var(--navy)]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              Watch the magic
            </button>
          </div>
        </div>
      </section>

      {/* ═══ BELOW THE FOLD — SEO + SCANNERS ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/10 py-20">
        <div className="max-w-4xl mx-auto px-6">
          {/* Founder one-liner */}
          <ScrollReveal>
            <div className="text-center mb-16">
              <p className="text-2xl md:text-3xl font-bold text-white max-w-2xl mx-auto leading-relaxed">
                &ldquo;Built by someone who&apos;s done it at scale. Priced for someone who hasn&apos;t.&rdquo;
              </p>
              <p className="mt-4 text-white/40 text-sm">&mdash; Damara, Founder</p>
            </div>
          </ScrollReveal>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-20">
            <AnimatedStat value="60s" label="Per proposal" />
            <AnimatedStat value="$26K" label="Recovered yearly" />
            <AnimatedStat value="10hrs" label="Saved per week" />
            <AnimatedStat value="$29" label="Per month" />
          </div>

          {/* Pricing preview */}
          <ScrollReveal>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto mb-10">
              {/* Free */}
              <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                <div className="text-sm font-bold text-white/40 uppercase tracking-wider mb-2">Free</div>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-4xl font-extrabold text-white">$0</span>
                  <span className="text-white/40 text-sm">/mo</span>
                </div>
                <ul className="space-y-2 text-sm text-white/60 mb-6">
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 3 AI proposals/month</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 1 team member</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> PDF export</li>
                </ul>
                <Link
                  href="/signup"
                  className="block text-center w-full py-2.5 border border-white/20 text-white font-bold rounded-lg hover:border-[var(--gold)] hover:text-[var(--gold)] transition-colors text-sm"
                >
                  Get Started
                </Link>
              </div>

              {/* Starter */}
              <div className="bg-white/5 border-2 border-[var(--gold)] rounded-xl p-6 relative">
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-[var(--gold)] text-[var(--navy)] text-[10px] font-bold rounded-full uppercase tracking-wider">
                  Most Popular
                </div>
                <div className="text-sm font-bold text-[var(--gold)] uppercase tracking-wider mb-2">Starter</div>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-4xl font-extrabold text-white">$29</span>
                  <span className="text-white/40 text-sm">/mo</span>
                </div>
                <ul className="space-y-2 text-sm text-white/60 mb-6">
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> Unlimited proposals</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 5 team members</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> AI Brain memory</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> Custom branding</li>
                </ul>
                <Link
                  href="/signup?plan=starter"
                  className="block text-center w-full py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
                >
                  Start Free Trial
                </Link>
              </div>
            </div>

            <p className="text-center">
              <Link href="/pricing" className="text-sm font-semibold text-[var(--gold)] hover:underline">
                See all plans &rarr;
              </Link>
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ FINAL CTA ═══ */}
      <section className="relative bg-[var(--navy)] py-20 overflow-hidden border-t border-white/5">
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 100%, rgba(247,184,68,0.08) 0%, transparent 50%)' }} />
        <div className="relative z-10 max-w-3xl mx-auto px-6 text-center">
          <ScrollReveal>
            <BootsLogo size="xl" variant="light" className="mb-6" />
            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
              Stop writing proposals.<br />Start closing deals.
            </h2>
            <p className="text-white/50 mb-8 max-w-lg mx-auto">
              Enterprise-grade AI. Small business price. Built by someone who knows the difference.
            </p>
            <Link
              href="/signup"
              className="inline-block px-10 py-4 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-lg shadow-lg hover:shadow-xl"
            >
              Start Free &mdash; No Credit Card
            </Link>
            <p className="mt-4 text-xs text-white/30">
              3 free AI proposals every month. Upgrade anytime.
            </p>
          </ScrollReveal>
        </div>
      </section>
    </>
  );
}
```

**Step 2: Run typecheck**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`
Expected: No errors

**Step 3: Run build**

Run: `npm run build 2>&1 | tail -20`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add app/\(public\)/page.tsx
git commit -m "feat: rewrite landing page as split-screen conversational experience"
```

---

## Task 7: Pre-Signup Profile Hydration

Wire up the onboarding page to check localStorage for a pre-extracted profile and skip steps that are already filled.

**Files:**
- Modify: `app/onboarding/page.tsx` — add localStorage hydration on mount

**Step 1: Read the onboarding page**

Read: `app/onboarding/page.tsx` — understand the current structure before modifying.

**Step 2: Add localStorage hydration**

In the onboarding page component, after the existing state initialization, add a `useEffect` that checks for `boots_presignup_profile` in localStorage:

```typescript
useEffect(() => {
  try {
    const saved = localStorage.getItem('boots_presignup_profile');
    if (saved) {
      const profile = JSON.parse(saved);
      // Pre-fill the onboarding profile with extracted data
      // The chat will skip steps that already have data
      if (profile.companyName || profile.industry || profile.services) {
        // Send a message to Boots with the pre-filled data
        // so it can skip to confirmation
        const prefilledMsg = `[SYSTEM: Pre-signup profile loaded: ${JSON.stringify(profile)}. Skip to summary confirmation with this data pre-filled.]`;
        // Trigger the chat with prefilled context
        setPrefilledProfile(profile);
      }
      // Clean up localStorage
      localStorage.removeItem('boots_presignup_profile');
    }
  } catch { /* ignore storage errors */ }
}, []);
```

Note: The exact implementation depends on the current onboarding page structure. The implementer should read the file first (Step 1) and adapt the hydration logic to fit the existing component architecture. The key requirement is:
1. Check `localStorage` for `boots_presignup_profile` on mount
2. If found, pre-fill the onboarding chat with the extracted data
3. Clear `localStorage` after reading

**Step 3: Run typecheck**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`
Expected: No errors

**Step 4: Commit**

```bash
git add app/onboarding/page.tsx
git commit -m "feat: hydrate onboarding from pre-signup profile stored by landing page chat"
```

---

## Task 8: Tests

Write tests for the new public API endpoints and components.

**Files:**
- Create: `__tests__/unit/api/public-chat.test.ts`
- Create: `__tests__/unit/api/public-scan-website.test.ts`

**Step 1: Write public chat API tests**

Create `__tests__/unit/api/public-chat.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Anthropic
vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn().mockImplementation(() => ({
    messages: {
      create: vi.fn().mockResolvedValue({
        content: [{ type: 'text', text: 'Hey! Welcome to Boots.' }],
      }),
    },
  })),
}));

// Mock rate limiter
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockReturnValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { salesChat: { max: 10, windowSeconds: 60 } },
}));

// Mock api-helpers
vi.mock('@/lib/api-helpers', () => ({
  parseJsonBody: vi.fn().mockImplementation(async (req: Request) => req.json()),
}));

import { POST } from '@/app/api/public/chat/route';

function makeRequest(body: Record<string, unknown>): Request {
  return new Request('http://localhost/api/public/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.4' },
    body: JSON.stringify(body),
  }) as unknown as Request;
}

describe('POST /api/public/chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 400 when messages are empty', async () => {
    const res = await POST(makeRequest({ messages: [] }) as never);
    expect(res.status).toBe(400);
  });

  it('returns a chat response without requiring auth', async () => {
    const res = await POST(makeRequest({
      messages: [{ role: 'user', content: 'Hello' }],
    }) as never);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.message).toBeDefined();
  });

  it('returns 429 when rate limited', async () => {
    const { checkRateLimit } = await import('@/lib/rate-limit');
    (checkRateLimit as ReturnType<typeof vi.fn>).mockReturnValueOnce({
      allowed: false, remaining: 0, resetAt: Date.now() + 60000,
    });

    const res = await POST(makeRequest({
      messages: [{ role: 'user', content: 'Hello' }],
    }) as never);
    expect(res.status).toBe(429);
  });

  it('parses demo triggers from response', async () => {
    const Anthropic = (await import('@anthropic-ai/sdk')).default;
    (Anthropic as unknown as ReturnType<typeof vi.fn>).mockImplementation(() => ({
      messages: {
        create: vi.fn().mockResolvedValue({
          content: [{ type: 'text', text: 'Watch this! <demo>onboarding</demo>' }],
        }),
      },
    }));

    const res = await POST(makeRequest({
      messages: [{ role: 'user', content: 'Show me' }],
    }) as never);
    const data = await res.json();
    expect(data.demoTrigger).toBe('onboarding');
    expect(data.message).toBe('Watch this!');
  });
});
```

**Step 2: Write scan-website API tests**

Create `__tests__/unit/api/public-scan-website.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Anthropic
vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn().mockImplementation(() => ({
    messages: {
      create: vi.fn().mockResolvedValue({
        content: [{
          type: 'text',
          text: '{"companyName":"Acme Corp","industry":"technology","services":["web dev","consulting"],"tone":"professional","differentiator":"Fast delivery","location":"Chicago, IL"}',
        }],
      }),
    },
  })),
}));

// Mock rate limiter
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockReturnValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { salesChat: { max: 10, windowSeconds: 60 } },
}));

vi.mock('@/lib/api-helpers', () => ({
  parseJsonBody: vi.fn().mockImplementation(async (req: Request) => req.json()),
}));

// Mock global fetch for website scanning
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

import { POST } from '@/app/api/public/scan-website/route';

function makeRequest(body: Record<string, unknown>): Request {
  return new Request('http://localhost/api/public/scan-website', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.4' },
    body: JSON.stringify(body),
  }) as unknown as Request;
}

describe('POST /api/public/scan-website', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: website responds OK
    mockFetch.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve('<html><body><h1>Acme Corp</h1></body></html>'),
    });
  });

  it('returns 400 when URL is missing', async () => {
    const res = await POST(makeRequest({}) as never);
    expect(res.status).toBe(400);
  });

  it('returns 400 for localhost URLs (SSRF prevention)', async () => {
    const res = await POST(makeRequest({ url: 'http://localhost:3000' }) as never);
    expect(res.status).toBe(400);
  });

  it('returns 400 for private IP URLs', async () => {
    const res = await POST(makeRequest({ url: 'http://192.168.1.1' }) as never);
    expect(res.status).toBe(400);
  });

  it('extracts a business profile from a public URL', async () => {
    const res = await POST(makeRequest({ url: 'https://acmecorp.com' }) as never);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.profile).toBeDefined();
    expect(data.profile.companyName).toBe('Acme Corp');
  });

  it('returns 422 when website is unreachable', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 404 });
    const res = await POST(makeRequest({ url: 'https://doesnotexist.invalid' }) as never);
    expect(res.status).toBe(422);
  });
});
```

**Step 3: Run tests**

Run: `npx vitest run __tests__/unit/api/public-chat.test.ts __tests__/unit/api/public-scan-website.test.ts 2>&1 | tail -20`
Expected: All tests pass

**Step 4: Commit**

```bash
git add __tests__/unit/api/public-chat.test.ts __tests__/unit/api/public-scan-website.test.ts
git commit -m "test: add unit tests for public chat and website scanner endpoints"
```

---

## Task 9: Final Verification

Run the full verification suite.

**Step 1: Lint**

Run: `npm run lint 2>&1 | tail -10`
Expected: No errors

**Step 2: Typecheck**

Run: `npm run typecheck 2>&1 | tail -10`
Expected: No errors

**Step 3: Tests**

Run: `npm test 2>&1 | tail -20`
Expected: All tests pass

**Step 4: Build**

Run: `npm run build 2>&1 | tail -20`
Expected: Build succeeds

**Step 5: Final commit (if any fixes needed)**

Only if previous steps required fixes.

---

## Summary of Changes

| File | Action | Description |
|------|--------|-------------|
| `lib/boots-system-prompt.ts` | Modify | Add `sales` mode with full conversational sales prompt |
| `lib/boots-knowledge.ts` | Modify | Add enterprise infrastructure + founder + competitive knowledge |
| `lib/rate-limit.ts` | Modify | Add `salesChat` rate limit preset |
| `app/api/public/chat/route.ts` | Create | Public chat endpoint (no auth, rate-limited) |
| `app/api/public/scan-website/route.ts` | Create | Public website scanner (SSRF-protected) |
| `components/landing/DemoOrchestrator.tsx` | Create | Multi-sequence demo component (onboarding/proposal/enterprise) |
| `components/landing/SalesChat.tsx` | Create | Sales-mode chat panel for landing page |
| `app/(public)/page.tsx` | Rewrite | Split-screen layout (demo left, chat right) |
| `app/onboarding/page.tsx` | Modify | Hydrate from localStorage pre-signup profile |
| `__tests__/unit/api/public-chat.test.ts` | Create | Public chat API tests |
| `__tests__/unit/api/public-scan-website.test.ts` | Create | Website scanner API tests |
