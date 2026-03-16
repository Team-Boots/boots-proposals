# Lead Capture Pipeline — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Turn the landing page SalesChat into a lead capture funnel that persists leads, sends real follow-up emails via Resend, and makes leads visible in the portal dashboard.

**Architecture:** New public API route (`/api/public/leads`) uses `supabaseAdmin()` to write leads to the existing `clients` table (status='lead') and `prospect_intelligence` table. Resend npm package sends a personalized follow-up email. SalesChat is modified to collect name + email in a 5-exchange flow, then POST to the leads endpoint.

**Tech Stack:** Next.js API route, Supabase (service role), Resend (npm), existing rate limiting + validation patterns.

**Design doc:** `docs/plans/2026-03-09-lead-capture-pipeline-design.md`

---

## Task 1: Install Resend dependency

**Files:**
- Modify: `package.json`

**Step 1: Install resend**

```bash
npm install resend
```

**Step 2: Verify installation**

```bash
npm ls resend
```

Expected: `resend@X.X.X` listed under dependencies.

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add resend dependency for lead follow-up emails"
```

---

## Task 2: Create the lead follow-up email template

**Files:**
- Create: `lib/lead-email-template.ts`
- Test: `__tests__/lead-email-template.test.ts`

**Step 1: Write the failing test**

Create `__tests__/lead-email-template.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildLeadFollowUpEmail } from '@/lib/lead-email-template';

describe('buildLeadFollowUpEmail', () => {
  it('returns subject and html with personalized content', () => {
    const result = buildLeadFollowUpEmail({
      name: 'Jake',
      companyName: 'LandscapingPros',
      industry: 'landscaping',
      services: ['residential mowing', 'commercial maintenance'],
      insights: ['Strong service pages but no case studies', 'No pricing visibility'],
      calendarLink: 'https://calendar.app.google/test',
      signupLink: 'https://agentboots.ai/signup',
    });

    expect(result.subject).toBe('Ideas for LandscapingPros');
    expect(result.html).toContain('Jake');
    expect(result.html).toContain('LandscapingPros');
    expect(result.html).toContain('residential mowing');
    expect(result.html).toContain('Strong service pages but no case studies');
    expect(result.html).toContain('https://calendar.app.google/test');
    expect(result.html).toContain('https://agentboots.ai/signup');
  });

  it('handles missing optional fields gracefully', () => {
    const result = buildLeadFollowUpEmail({
      name: 'Sam',
      companyName: 'SamCo',
      calendarLink: 'https://calendar.app.google/test',
      signupLink: 'https://agentboots.ai/signup',
    });

    expect(result.subject).toBe('Ideas for SamCo');
    expect(result.html).toContain('Sam');
    expect(result.html).not.toContain('undefined');
    expect(result.html).not.toContain('null');
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run __tests__/lead-email-template.test.ts
```

Expected: FAIL — module not found.

**Step 3: Write the email template**

Create `lib/lead-email-template.ts`:

```ts
interface LeadEmailParams {
  name: string;
  companyName: string;
  industry?: string;
  services?: string[];
  insights?: string[];
  calendarLink: string;
  signupLink: string;
}

export function buildLeadFollowUpEmail(params: LeadEmailParams): {
  subject: string;
  html: string;
} {
  const { name, companyName, industry, services, insights, calendarLink, signupLink } = params;

  const subject = `Ideas for ${companyName}`;

  const industryLine = industry ? `You're in ${industry}` : '';
  const servicesLine = services?.length
    ? `${industryLine ? ' offering ' : 'Offering '}${services.slice(0, 3).join(', ')}`
    : '';
  const profileSummary = industryLine || servicesLine
    ? `<li>${industryLine}${servicesLine}</li>`
    : '';

  const insightLines = (insights || [])
    .map((i) => `<li>${i}</li>`)
    .join('\n');

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 40px 20px; color: #1a1a2e;">
  <div style="text-align: center; margin-bottom: 32px;">
    <div style="font-size: 24px; font-weight: 700; color: #1a1a2e;">Boots AI</div>
  </div>

  <p style="font-size: 16px; line-height: 1.6;">Hi ${name},</p>

  <p style="font-size: 16px; line-height: 1.6;">Thanks for chatting with Boots! Here's what I noticed about ${companyName}:</p>

  <ul style="font-size: 15px; line-height: 1.8; color: #333;">
    ${profileSummary}
    ${insightLines}
    <li>Businesses like yours close more deals with professional, branded proposals that clients can review on any device.</li>
  </ul>

  <p style="font-size: 16px; line-height: 1.6;">Ready to see how it works?</p>

  <div style="text-align: center; margin: 32px 0;">
    <a href="${calendarLink}" style="display: inline-block; padding: 14px 28px; background-color: #1a1a2e; color: #d4af37; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; margin-right: 12px;">Book a Free Consult</a>
    <a href="${signupLink}" style="display: inline-block; padding: 14px 28px; background-color: #d4af37; color: #1a1a2e; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px;">Start Free</a>
  </div>

  <p style="font-size: 14px; color: #888; margin-top: 40px;">— Boots</p>
</body>
</html>`;

  return { subject, html };
}
```

**Step 4: Run test to verify it passes**

```bash
npx vitest run __tests__/lead-email-template.test.ts
```

Expected: PASS (2 tests).

**Step 5: Commit**

```bash
git add lib/lead-email-template.ts __tests__/lead-email-template.test.ts
git commit -m "feat: add lead follow-up email template with tests"
```

---

## Task 3: Create the leads API route

**Files:**
- Create: `app/api/public/leads/route.ts`
- Test: `__tests__/api-public-leads.test.ts`
- Reference: `app/api/public/waitlist/route.ts` (pattern to follow)
- Reference: `lib/rate-limit.ts` (use `RATE_LIMITS.salesChat`)
- Reference: `lib/supabase.ts:57-61` (`supabaseAdmin()`)

**Step 1: Write the failing test**

Create `__tests__/api-public-leads.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock supabaseAdmin before importing route
const mockInsert = vi.fn();
const mockUpsert = vi.fn();
const mockSelect = vi.fn();
const mockSingle = vi.fn();
const mockEq = vi.fn();

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      if (table === 'clients') {
        return {
          select: () => ({ eq: () => ({ eq: () => ({ single: () => Promise.resolve({ data: null, error: null }) }) }) }),
          insert: () => {
            mockInsert();
            return { select: () => ({ single: () => Promise.resolve({ data: { id: 'lead-123' }, error: null }) }) };
          },
          update: () => ({ eq: () => Promise.resolve({ data: null, error: null }) }),
        };
      }
      if (table === 'prospect_intelligence') {
        return {
          upsert: (data: unknown) => {
            mockUpsert(data);
            return Promise.resolve({ error: null });
          },
        };
      }
      return {};
    },
  }),
}));

// Mock resend
const mockSendEmail = vi.fn().mockResolvedValue({ id: 'email-123' });
vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: { send: mockSendEmail },
  })),
}));

// Mock rate limit
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: () => ({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { salesChat: { max: 10, windowSeconds: 60 } },
}));

// Mock env vars
vi.stubEnv('BOOTS_LEAD_ORG_ID', 'org-uuid-123');
vi.stubEnv('RESEND_API_KEY', 'test-resend-key');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://test.supabase.co');
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key');

import { POST } from '@/app/api/public/leads/route';
import { NextRequest } from 'next/server';

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest('http://localhost:3000/api/public/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/public/leads', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 400 when name is missing', async () => {
    const res = await POST(makeRequest({ email: 'a@b.com' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 when email is invalid', async () => {
    const res = await POST(makeRequest({ name: 'Jake', email: 'not-an-email' }));
    expect(res.status).toBe(400);
  });

  it('creates lead and returns success on valid input', async () => {
    const res = await POST(makeRequest({
      name: 'Jake Miller',
      email: 'jake@landscapingpros.com',
      website_url: 'https://landscapingpros.com',
      profile: { companyName: 'LandscapingPros', industry: 'landscaping' },
    }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.lead_id).toBe('lead-123');
    expect(mockInsert).toHaveBeenCalled();
    expect(mockUpsert).toHaveBeenCalled();
  });

  it('still saves lead when Resend email fails', async () => {
    mockSendEmail.mockRejectedValueOnce(new Error('DNS not verified'));
    const res = await POST(makeRequest({
      name: 'Jake',
      email: 'jake@test.com',
      profile: { companyName: 'TestCo' },
    }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(mockInsert).toHaveBeenCalled();
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run __tests__/api-public-leads.test.ts
```

Expected: FAIL — module `@/app/api/public/leads/route` not found.

**Step 3: Write the leads route**

Create `app/api/public/leads/route.ts`:

```ts
import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { parseJsonBody } from '@/lib/api-helpers';
import { buildLeadFollowUpEmail } from '@/lib/lead-email-template';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CALENDAR_LINK = 'https://calendar.app.google/PfTBMouEBSmeRJLP9';
const SIGNUP_BASE = 'https://agentboots.ai/signup';

interface LeadRequestBody {
  name?: string;
  email?: string;
  website_url?: string;
  profile?: {
    companyName?: string;
    industry?: string;
    services?: string[];
    tone?: string;
    differentiator?: string;
    location?: string;
  };
}

export async function POST(request: NextRequest) {
  // Rate limit
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const { allowed } = checkRateLimit(ip, 'leads', RATE_LIMITS.salesChat);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  // Parse body
  const body = await parseJsonBody<LeadRequestBody>(request);
  if (body instanceof Response) return body;

  // Validate required fields
  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase();
  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json({ error: 'Valid email is required' }, { status: 400 });
  }

  const orgId = process.env.BOOTS_LEAD_ORG_ID;
  if (!orgId) {
    console.error('[Leads] BOOTS_LEAD_ORG_ID not configured');
    return NextResponse.json({ error: 'Lead capture not configured' }, { status: 500 });
  }

  const profile = body.profile || {};
  const websiteUrl = body.website_url || null;
  const admin = supabaseAdmin();

  // Check for existing lead by email in this org (dedup)
  const { data: existing } = await admin
    .from('clients')
    .select('id')
    .eq('org_id', orgId)
    .eq('email', email)
    .single();

  let leadId: string;

  if (existing) {
    // Update existing lead
    await admin
      .from('clients')
      .update({
        name,
        website_url: websiteUrl,
        service_category: profile.industry || '',
        notes: `Source: landing page chat | ${profile.companyName || 'Unknown'}`,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id);
    leadId = existing.id;
  } else {
    // Insert new lead
    const { data: newLead, error: insertError } = await admin
      .from('clients')
      .insert({
        org_id: orgId,
        name,
        email,
        website_url: websiteUrl,
        service_category: profile.industry || '',
        status: 'lead',
        notes: `Source: landing page chat | ${profile.companyName || 'Unknown'}`,
      })
      .select('id')
      .single();

    if (insertError || !newLead) {
      console.error('[Leads] Failed to insert client:', insertError);
      return NextResponse.json({ error: 'Failed to save lead' }, { status: 500 });
    }
    leadId = newLead.id;
  }

  // Upsert prospect intelligence (fire-and-forget style — don't block on error)
  if (profile.companyName) {
    await admin
      .from('prospect_intelligence')
      .upsert(
        {
          org_id: orgId,
          prospect_name: profile.companyName,
          website_url: websiteUrl,
          profile: { ...profile, contact: { name, email } },
        },
        { onConflict: 'org_id,prospect_name' },
      )
      .then(({ error }) => {
        if (error) console.error('[Leads] prospect_intelligence upsert failed:', error);
      });
  }

  // Send follow-up email via Resend (fire-and-forget — don't block response)
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const resend = new Resend(resendKey);
      const emailContent = buildLeadFollowUpEmail({
        name,
        companyName: profile.companyName || 'your business',
        industry: profile.industry,
        services: profile.services,
        calendarLink: CALENDAR_LINK,
        signupLink: `${SIGNUP_BASE}?lead_id=${leadId}`,
      });

      await resend.emails.send({
        from: 'Boots <boots@agentboots.ai>',
        to: email,
        subject: emailContent.subject,
        html: emailContent.html,
      });
    } catch (err) {
      // Email failure must NOT block lead capture
      console.error('[Leads] Resend email failed:', err);
    }
  }

  return NextResponse.json({ success: true, lead_id: leadId });
}
```

**Step 4: Run test to verify it passes**

```bash
npx vitest run __tests__/api-public-leads.test.ts
```

Expected: PASS (4 tests).

**Step 5: Commit**

```bash
git add app/api/public/leads/route.ts __tests__/api-public-leads.test.ts
git commit -m "feat: add public leads API endpoint with dedup and Resend email"
```

---

## Task 4: Update the sales chat system prompt

**Files:**
- Modify: `lib/boots-system-prompt.ts:199-273` (the `ctx.mode === 'sales'` block)

**Step 1: Write the failing test**

Create or update `__tests__/boots-system-prompt.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildBootsSystemPrompt } from '@/lib/boots-system-prompt';

describe('buildBootsSystemPrompt - sales mode', () => {
  it('includes lead capture instructions', () => {
    const prompt = buildBootsSystemPrompt({
      mode: 'sales',
      documentType: null,
    });

    expect(prompt).toContain('LEAD CAPTURE FLOW');
    expect(prompt).toContain("What's your name?");
    expect(prompt).toContain('Best email');
    expect(prompt).toContain('<lead_captured>');
  });

  it('mentions 5 exchange limit', () => {
    const prompt = buildBootsSystemPrompt({
      mode: 'sales',
      documentType: null,
    });

    expect(prompt).toContain('5 exchanges');
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run __tests__/boots-system-prompt.test.ts
```

Expected: FAIL — prompt doesn't contain 'LEAD CAPTURE FLOW' yet.

**Step 3: Update the sales prompt**

Modify `lib/boots-system-prompt.ts`. Replace the sales mode block (the `if (ctx.mode === 'sales')` section starting at line 199) with an updated version that:

1. Changes `CONVERSATION FLOW` to a 5-exchange lead capture arc
2. Adds `<lead_captured>` tag for the frontend to detect
3. Removes the "3 exchange" hard close
4. Guides Boots to ask for name at exchange 2, email at exchange 3

The key changes to the prompt text:

```
LEAD CAPTURE FLOW — follow this arc naturally:

EXCHANGE 1: Visitor shares their website URL. Trigger scan.
<extracted>{"action":"scan_url","url":"THE_URL"}</extracted>
Say: "Let me take a look..."

EXCHANGE 2: Share ONE sentence of real insight from the scan. Then ask for their name.
Example: "Jake's Landscaping — you've got strong service pages but no case studies or pricing tiers. A proposal with before/after galleries would help homeowners say yes faster. What's your name?"

EXCHANGE 3: Use their name. Offer to send a breakdown via email. Ask for their email.
Example: "Jake, I can send you a breakdown of what a proposal system would look like for LandscapingPros. Best email?"

When you have BOTH name and email, emit:
<lead_captured>{"name":"Jake","email":"jake@example.com"}</lead_captured>
Say: "Sent! Check your inbox."

EXCHANGE 4: Show CTAs. Say: "You can also book a free consult or start building right now."

EXCHANGE 5: Buffer. If they keep chatting, show CTAs again and close.

CRITICAL: You have MAXIMUM 5 exchanges. By exchange 4 you MUST have captured lead info or be directing to signup. Do NOT skip asking for name and email — this is the whole point. If they refuse to give info, gracefully direct to signup.
```

**Step 4: Run test to verify it passes**

```bash
npx vitest run __tests__/boots-system-prompt.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add lib/boots-system-prompt.ts __tests__/boots-system-prompt.test.ts
git commit -m "feat: update sales chat prompt for 5-exchange lead capture flow"
```

---

## Task 5: Update SalesChat component for lead capture

**Files:**
- Modify: `components/landing/SalesChat.tsx`

This is the largest change. Modifications:

1. Change `MAX_USER_EXCHANGES` from `3` to `5`
2. Add state for `leadCaptured` (boolean) and `leadName`/`leadEmail`
3. Parse `<lead_captured>` tag from chat API response (similar to how `<extracted>` is parsed)
4. When `<lead_captured>` is detected, POST to `/api/public/leads`
5. After lead capture, show dual CTA (Book Consult + Start Free) instead of just signup CTA
6. Add Google Calendar link constant

**Step 1: Write the failing test**

Create `__tests__/sales-chat-lead-capture.test.ts`:

```ts
import { describe, it, expect } from 'vitest';

// Test the lead_captured tag parsing logic (extracted to a utility)
import { parseLeadCaptured } from '@/components/landing/sales-chat-utils';

describe('parseLeadCaptured', () => {
  it('extracts name and email from lead_captured tag', () => {
    const text = 'Sent! Check your inbox. <lead_captured>{"name":"Jake","email":"jake@test.com"}</lead_captured>';
    const result = parseLeadCaptured(text);
    expect(result).toEqual({ name: 'Jake', email: 'jake@test.com' });
  });

  it('returns null when no tag present', () => {
    const result = parseLeadCaptured('Just a normal message');
    expect(result).toBeNull();
  });

  it('returns null on malformed JSON', () => {
    const result = parseLeadCaptured('<lead_captured>not json</lead_captured>');
    expect(result).toBeNull();
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run __tests__/sales-chat-lead-capture.test.ts
```

Expected: FAIL — module not found.

**Step 3: Create the utility**

Create `components/landing/sales-chat-utils.ts`:

```ts
export interface LeadInfo {
  name: string;
  email: string;
}

export function parseLeadCaptured(text: string): LeadInfo | null {
  const match = text.match(/<lead_captured>\s*([\s\S]*?)\s*<\/lead_captured>/);
  if (!match) return null;

  try {
    const parsed = JSON.parse(match[1]);
    if (parsed.name && parsed.email) {
      return { name: parsed.name, email: parsed.email };
    }
    return null;
  } catch {
    return null;
  }
}

export function stripLeadCapturedTag(text: string): string {
  return text.replace(/<lead_captured>[\s\S]*?<\/lead_captured>/g, '').trim();
}
```

**Step 4: Run test to verify it passes**

```bash
npx vitest run __tests__/sales-chat-lead-capture.test.ts
```

Expected: PASS.

**Step 5: Update SalesChat.tsx**

Key changes to `components/landing/SalesChat.tsx`:

```diff
- const MAX_USER_EXCHANGES = 3;
+ const MAX_USER_EXCHANGES = 5;

+ const CALENDAR_URL = 'https://calendar.app.google/PfTBMouEBSmeRJLP9';
```

Add imports:
```ts
import { parseLeadCaptured, stripLeadCapturedTag } from './sales-chat-utils';
```

Add state:
```ts
const [leadCaptured, setLeadCaptured] = useState(false);
```

In `sendMessage`, after receiving the chat API response and before the exchange cap check, add lead capture detection:

```ts
// Check for lead capture tag in response
const leadInfo = parseLeadCaptured(data.message);
if (leadInfo && extractedProfile) {
  // POST to leads endpoint (fire-and-forget — don't block UI)
  fetch('/api/public/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: leadInfo.name,
      email: leadInfo.email,
      website_url: (extractedProfile as Record<string, string>).website_url || null,
      profile: extractedProfile,
    }),
  }).catch(() => {
    // Lead capture failure is silent to the visitor
  });
  setLeadCaptured(true);

  // Strip the tag from the displayed message
  data.message = stripLeadCapturedTag(data.message);
}
```

Update the CTA section (replace the existing `chatCapped` block):

```tsx
{/* CTAs — shown after lead capture or conversation cap */}
{(leadCaptured || chatCapped) && (
  <div className="flex flex-col items-center gap-3 pt-2 pb-4">
    <a
      href={CALENDAR_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-block px-8 py-3 rounded-xl bg-[var(--navy)] text-[var(--gold)] font-bold text-sm border-2 border-[var(--gold)] hover:bg-[var(--gold)] hover:text-[var(--navy)] transition-colors shadow-lg"
    >
      Book a Free Consult
    </a>
    <a
      href={SIGNUP_URL}
      className="inline-block px-8 py-3 rounded-xl bg-[var(--gold)] text-[var(--navy)] font-bold text-sm hover:bg-[var(--gold-dark)] transition-colors shadow-lg"
    >
      Start Free — Build Your First Proposal
    </a>
  </div>
)}
```

**Step 6: Run full test suite**

```bash
npx vitest run
```

Expected: All tests pass.

**Step 7: Commit**

```bash
git add components/landing/SalesChat.tsx components/landing/sales-chat-utils.ts __tests__/sales-chat-lead-capture.test.ts
git commit -m "feat: add lead capture to SalesChat with dual CTAs"
```

---

## Task 6: Update chat API to pass through lead_captured tag

**Files:**
- Modify: `app/api/public/chat/route.ts:25-61` (the `parseSalesResponse` function)

The `parseSalesResponse` function currently strips `<extracted>`, `<cards>`, and `<demo>` tags. It needs to also handle `<lead_captured>` — but we want it to **pass through** to the client (the frontend parses it). So no change is needed to stripping logic — the tag will be included in `cleanMessage` by default.

**Step 1: Verify no change needed**

Read `parseSalesResponse` in `app/api/public/chat/route.ts:25-61`. Confirm that `<lead_captured>` is NOT in the regex replacements, so it will appear in `cleanMessage`.

Actually — we should strip it from the visible message and pass it as a structured field, consistent with how `extracted` and `cards` work.

Modify `parseSalesResponse`:

```ts
function parseSalesResponse(text: string): ParsedResponse {
  const extractedMatch = text.match(/<extracted>\s*([\s\S]*?)\s*<\/extracted>/);
  const cardsMatch = text.match(/<cards>\s*([\s\S]*?)\s*<\/cards>/);
  const demoMatch = text.match(/<demo>\s*([\s\S]*?)\s*<\/demo>/);
  const leadMatch = text.match(/<lead_captured>\s*([\s\S]*?)\s*<\/lead_captured>/);

  const cleanMessage = text
    .replace(/<extracted>[\s\S]*?<\/extracted>/g, '')
    .replace(/<cards>[\s\S]*?<\/cards>/g, '')
    .replace(/<demo>[\s\S]*?<\/demo>/g, '')
    .replace(/<lead_captured>[\s\S]*?<\/lead_captured>/g, '')
    .trim();

  // ... existing extracted/cards/demo parsing ...

  let leadCaptured: { name: string; email: string } | null = null;
  if (leadMatch) {
    try {
      const parsed = JSON.parse(leadMatch[1]);
      if (parsed.name && parsed.email) {
        leadCaptured = { name: parsed.name, email: parsed.email };
      }
    } catch { /* ignore */ }
  }

  return { cleanMessage, extracted, action, cards, demoTrigger, leadCaptured };
}
```

Update `ParsedResponse` interface:
```ts
interface ParsedResponse {
  cleanMessage: string;
  extracted: Record<string, unknown> | null;
  action: string | null;
  cards: Array<{ icon: string; label: string; value: string; description?: string }> | null;
  demoTrigger: string | null;
  leadCaptured: { name: string; email: string } | null;
}
```

Update the response JSON:
```ts
return NextResponse.json({
  message: cleanMessage,
  extracted,
  action,
  cards,
  demoTrigger,
  leadCaptured,
});
```

**Step 2: Update SalesChat to use structured field instead of parsing raw message**

In `SalesChat.tsx`, update `ChatApiResponse`:
```ts
interface ChatApiResponse {
  message: string;
  extracted: Record<string, unknown> | null;
  action: string | null;
  cards: ChatCard[] | null;
  demoTrigger: string | null;
  leadCaptured: { name: string; email: string } | null;
}
```

In `sendMessage`, replace the `parseLeadCaptured` call with:
```ts
if (data.leadCaptured && extractedProfile) {
  fetch('/api/public/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: data.leadCaptured.name,
      email: data.leadCaptured.email,
      website_url: (extractedProfile as Record<string, string>).website_url || null,
      profile: extractedProfile,
    }),
  }).catch(() => {});
  setLeadCaptured(true);
}
```

**Step 3: Run tests**

```bash
npx vitest run
```

Expected: All tests pass.

**Step 4: Commit**

```bash
git add app/api/public/chat/route.ts components/landing/SalesChat.tsx
git commit -m "feat: parse lead_captured tag server-side and pass as structured field"
```

---

## Task 7: Add environment variables

**Files:**
- Modify: `.env.example`

**Step 1: Update .env.example**

Add these lines to `.env.example`:

```
# Lead capture pipeline
BOOTS_LEAD_ORG_ID=           # Damara's org UUID — all leads flow here
RESEND_API_KEY=              # Resend API key for sending lead follow-up emails
```

**Step 2: Commit**

```bash
git add .env.example
git commit -m "docs: add lead capture env vars to .env.example"
```

**Step 3: Set values in Vercel (manual)**

In Vercel dashboard → Settings → Environment Variables:
- `BOOTS_LEAD_ORG_ID` = Damara's org UUID (query from Supabase: `SELECT id FROM organizations WHERE ...`)
- `RESEND_API_KEY` = Key from Resend dashboard

These are server-side only (NOT `NEXT_PUBLIC_*`).

---

## Task 8: Full build verification

**Step 1: Run lint**

```bash
npm run lint
```

Expected: No errors.

**Step 2: Run typecheck**

```bash
npm run typecheck
```

Expected: No errors.

**Step 3: Run tests**

```bash
npm test
```

Expected: All tests pass.

**Step 4: Run build**

```bash
npm run build
```

Expected: Build succeeds.

**Step 5: Commit any fixes needed, then final commit**

```bash
git add -A
git commit -m "chore: build verification — lint, typecheck, test, build all pass"
```

---

## Task 9: QA — Invoke agent team

**Ace** has completed implementation. Now:

1. **Jerry** — Review all test files, add any missing edge cases:
   - `__tests__/lead-email-template.test.ts`
   - `__tests__/api-public-leads.test.ts`
   - `__tests__/sales-chat-lead-capture.test.ts`
   - `__tests__/boots-system-prompt.test.ts`

2. **Tom** — Run full QA checklist:
   - `npm run lint && npm run typecheck && npm test && npm run build`
   - Smoke test: Landing page loads, chat works, no console errors
   - Smoke test: `/clients` page loads (leads visible after env vars are set)
   - Smoke test: Public URLs still work (`/p/`, `/c/`, `/r/` slugs)
   - Smoke test: Auth flow (signup, login) unaffected

3. **Security Reviewer** — Audit `app/api/public/leads/route.ts`:
   - Input validation (email regex, name required)
   - Rate limiting active
   - `BOOTS_LEAD_ORG_ID` is server-side only
   - `RESEND_API_KEY` is server-side only
   - No caller-controlled org_id or table selection
   - No XSS in email template (all values are text, no raw HTML injection)

---

## Summary

| Task | What | Files |
|------|------|-------|
| 1 | Install resend | `package.json` |
| 2 | Email template + tests | `lib/lead-email-template.ts`, `__tests__/lead-email-template.test.ts` |
| 3 | Leads API route + tests | `app/api/public/leads/route.ts`, `__tests__/api-public-leads.test.ts` |
| 4 | Update sales prompt | `lib/boots-system-prompt.ts`, `__tests__/boots-system-prompt.test.ts` |
| 5 | SalesChat lead capture + tests | `components/landing/SalesChat.tsx`, `components/landing/sales-chat-utils.ts`, `__tests__/sales-chat-lead-capture.test.ts` |
| 6 | Chat API tag parsing | `app/api/public/chat/route.ts`, `components/landing/SalesChat.tsx` |
| 7 | Env vars | `.env.example` |
| 8 | Build verification | All files |
| 9 | QA agent team | Jerry → Tom → Security |
