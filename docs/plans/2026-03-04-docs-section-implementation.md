# Docs Section — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a professional `/docs` section with sidebar navigation, 4 content sections, and enterprise-grade styling that matches the portal's visual identity.

**Architecture:** Markdown files in `content/docs/` rendered via a `lib/docs.ts` utility (mirrors the existing `lib/blog.ts` pattern). Catch-all route at `app/dashboard/(public)/docs/[...slug]/page.tsx` with a sidebar component that reads frontmatter `section` and `order` fields to build grouped navigation. Same remark/gray-matter pipeline as blog, plus `remark-gfm` for tables.

**Tech Stack:** Next.js 16 (App Router), gray-matter, remark, remark-html, remark-gfm, Tailwind CSS + @tailwindcss/typography

**Note on `dangerouslySetInnerHTML`:** This plan uses the same pattern as the existing blog (`app/dashboard/(public)/blog/[slug]/page.tsx:71`). Content comes from local `.md` files committed to the repository — not from user input — so XSS risk is equivalent to the existing blog (none).

---

### Task 1: Install remark-gfm

The docs section needs GitHub Flavored Markdown for tables (API reference) and task lists.

**Step 1: Install the package**

Run: `npm install remark-gfm`
Expected: Added to `package.json` dependencies.

**Step 2: Verify installation**

Run: `grep remark-gfm package.json`
Expected: `"remark-gfm": "^X.X.X"` in dependencies.

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "feat(docs): add remark-gfm for table support"
```

---

### Task 2: Create lib/docs.ts

This mirrors `lib/blog.ts` but adds `section`, `order`, and `description` fields to frontmatter. It also uses `remark-gfm` for tables.

**Files:**
- Create: `lib/docs.ts`
- Reference: `lib/blog.ts` (existing pattern)

**Step 1: Create the docs utility**

Create `lib/docs.ts`:

```typescript
import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { remark } from 'remark';
import html from 'remark-html';
import remarkGfm from 'remark-gfm';

const DOCS_DIR = path.join(process.cwd(), 'content', 'docs');

export type DocSection = 'getting-started' | 'platform' | 'enterprise' | 'api';

export interface DocPage {
  slug: string;        // e.g. "getting-started/quickstart"
  title: string;
  description: string;
  section: DocSection;
  order: number;
}

export interface DocPageWithContent extends DocPage {
  contentHtml: string;
}

const SECTION_LABELS: Record<DocSection, string> = {
  'getting-started': 'Getting Started',
  'platform': 'Platform',
  'enterprise': 'Enterprise',
  'api': 'API Reference',
};

const SECTION_ORDER: DocSection[] = ['getting-started', 'platform', 'enterprise', 'api'];

export function getSectionLabel(section: DocSection): string {
  return SECTION_LABELS[section] ?? section;
}

export function getSectionOrder(): DocSection[] {
  return SECTION_ORDER;
}

/**
 * Recursively reads all .md files under content/docs/,
 * returning them with slugs like "getting-started/quickstart".
 */
export function getAllDocs(): DocPage[] {
  if (!fs.existsSync(DOCS_DIR)) return [];

  const docs: DocPage[] = [];

  function walk(dir: string, prefix: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        walk(path.join(dir, entry.name), prefix ? `${prefix}/${entry.name}` : entry.name);
      } else if (entry.name.endsWith('.md')) {
        const slug = prefix
          ? `${prefix}/${entry.name.replace(/\.md$/, '')}`
          : entry.name.replace(/\.md$/, '');
        const raw = fs.readFileSync(path.join(dir, entry.name), 'utf-8');
        const { data } = matter(raw);

        docs.push({
          slug,
          title: data.title ?? slug,
          description: data.description ?? '',
          section: data.section ?? 'getting-started',
          order: data.order ?? 99,
        });
      }
    }
  }

  walk(DOCS_DIR, '');

  // Sort by section order, then by page order within section
  return docs.sort((a, b) => {
    const sectionDiff = SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section);
    if (sectionDiff !== 0) return sectionDiff;
    return a.order - b.order;
  });
}

/**
 * Get a single doc page by its slug (e.g. "getting-started/quickstart").
 * Returns null if not found.
 */
export async function getDocBySlug(slug: string): Promise<DocPageWithContent | null> {
  const filePath = path.join(DOCS_DIR, `${slug}.md`);
  if (!fs.existsSync(filePath)) return null;

  const raw = fs.readFileSync(filePath, 'utf-8');
  const { data, content } = matter(raw);

  const result = await remark().use(remarkGfm).use(html).process(content);

  return {
    slug,
    title: data.title ?? slug,
    description: data.description ?? '',
    section: data.section ?? 'getting-started',
    order: data.order ?? 99,
    contentHtml: result.toString(),
  };
}

/**
 * Returns docs grouped by section, in display order.
 */
export function getDocsBySection(): { section: DocSection; label: string; pages: DocPage[] }[] {
  const allDocs = getAllDocs();

  return SECTION_ORDER
    .map((section) => ({
      section,
      label: SECTION_LABELS[section],
      pages: allDocs.filter((d) => d.section === section),
    }))
    .filter((group) => group.pages.length > 0);
}
```

**Step 2: Verify it compiles**

Run: `npx tsc --noEmit lib/docs.ts 2>&1 | head -20`
Expected: No errors (or only unrelated errors from other files).

**Step 3: Commit**

```bash
git add lib/docs.ts
git commit -m "feat(docs): add lib/docs.ts utility for markdown doc pages"
```

---

### Task 3: Create Initial Content Files

Create the `content/docs/` directory structure with 4 starter pages — one per section. These provide enough content to build and test the UI. More pages will be added later.

**Files:**
- Create: `content/docs/getting-started/welcome.md`
- Create: `content/docs/platform/how-it-works.md`
- Create: `content/docs/enterprise/security.md`
- Create: `content/docs/api/overview.md`

**Step 1: Create directory structure**

Run: `mkdir -p content/docs/getting-started content/docs/platform content/docs/enterprise content/docs/api`

**Step 2: Create content/docs/getting-started/welcome.md**

```markdown
---
title: "Welcome to Boots AI"
description: "What Boots AI is, who it's for, and how it helps you win more business"
section: "getting-started"
order: 1
---

# Welcome to Boots AI

Boots AI is an AI-powered proposal generation platform built for consultants, freelancers, and small businesses who want to win more clients without spending hours writing proposals.

## What Boots AI Does

- **Generates professional proposals** from a short conversation or notes
- **Learns your business** — your services, pricing, voice, and case studies
- **Creates contracts** ready for client signature
- **Tracks engagement** so you know when clients view your proposals

## Who It's For

Boots AI is designed for independent professionals and small teams:

- **Consultants** who respond to RFPs and client inquiries
- **Freelancers** who need to pitch services quickly
- **Agencies** with small teams managing multiple client proposals
- **Service businesses** that want to professionalize their sales process

## How It Works

1. **Train your Brain** — Add your services, pricing, past proposals, and brand voice
2. **Create a proposal** — Chat with Boots AI, paste your notes, or let the agent build it
3. **Review and send** — Edit the generated proposal, then share it with a tracking link
4. **Track and close** — See when clients view your proposal and follow up at the right time

## Next Steps

- [Quick Start Guide](/docs/getting-started/quickstart) — Create your first proposal in 5 minutes
- [Train the Brain](/docs/getting-started/train-the-brain) — Set up your services and pricing
- [Creating Proposals](/docs/getting-started/creating-proposals) — Three ways to generate proposals
```

**Step 3: Create content/docs/platform/how-it-works.md**

```markdown
---
title: "How It Works"
description: "Architecture overview — AI generates, you refine, clients see a polished result"
section: "platform"
order: 1
---

# How It Works

Boots AI uses a multi-step pipeline to generate proposals that match your business voice and pricing.

## The Pipeline

### 1. You Provide Context

Every proposal starts with context about the client and their needs. You can provide this in three ways:

- **Chat to Proposal** — Have a conversation with Boots AI about the client's requirements
- **Notes to Proposal** — Paste meeting notes, emails, or an RFP and let AI extract the key details
- **Agent to Proposal** — Give Boots AI a brief and let it research and generate autonomously

### 2. AI Generates a Draft

Boots AI combines your input with everything it knows about your business:

- Your service catalog and pricing
- Your brand voice and writing style
- Past proposals and case studies
- Industry-specific knowledge from your Brain

The result is a structured proposal with sections, pricing, and a professional layout.

### 3. You Review and Refine

The generated proposal opens in an editor where you can:

- Edit any section — headings, descriptions, pricing
- Reorder or remove sections
- Add custom content
- Preview exactly what the client will see

### 4. Client Receives a Polished Result

When you share a proposal, the client sees a branded, professional document with:

- Your company logo and colors
- Clear service descriptions and pricing
- A call to action to accept or discuss

## Data Flow

All data stays within your organization. Proposals are scoped to your account using row-level security — no other user or organization can access your data, proposals, or client information.
```

**Step 4: Create content/docs/enterprise/security.md**

This is converted from the existing `docs/enterprise-readiness/Enterprise Security & Audit Architecture` HTML file. The content below is extracted from the HTML body and converted to markdown.

```markdown
---
title: "Enterprise Security & Audit Architecture"
description: "Multi-tenant isolation, AI kill switches, runtime audit logs, and OWASP compliance"
section: "enterprise"
order: 1
---

# Enterprise Security & Audit Architecture

Boots Proposals is built with enterprise-grade security controls: multi-tenant data isolation at the database layer, a 3-level AI kill switch hierarchy, comprehensive audit logging, and alignment with OWASP LLM Top 10 risk categories.

## Multi-Tenant Data Isolation

Every table containing customer data includes an `org_id` column with PostgreSQL Row Level Security (RLS) policies that prevent cross-tenant reads, writes, updates, and deletes. RLS is enforced at the database layer — not in application code — which means tenant isolation cannot be bypassed by a bug in the API.

**Key controls:**

- 36 public tables with RLS policies scoped to organization
- Tenant context set via Supabase Auth JWT claims
- Automated isolation tests validate cross-tenant access is blocked on every deployment
- Service role access is restricted to background workers with explicit audit logging

## 3-Level AI Kill Switch Hierarchy

Boots Proposals implements a kill switch system that can halt AI generation at three levels:

| Level | Scope | Use Case |
|-------|-------|----------|
| **Level 1: Global** | Entire platform | Emergency stop for all AI generation |
| **Level 2: Organization** | Single tenant | Disable AI for a specific customer |
| **Level 3: Job** | Single generation | Cancel a specific running job |

The worker process checks all three levels before processing each job. Every kill switch activation is recorded in the audit log with the actor, timestamp, scope, and reason.

## Runtime Audit Logging

The audit log captures security-relevant events across the platform:

- **Kill switch events** — activation, deactivation, scope, reason
- **AI generation events** — requested, completed, failed, retried
- **Authentication events** — login success/failure, signup, invite redemption
- **Billing events** — subscription changes, payment success/failure

Each event includes actor scope, user identity, IP address, user agent, and contextual metadata. Audit logs are written via a fire-and-forget pattern using the Supabase service role to ensure they cannot be tampered with by end users.

## Security Headers

All responses include defense-in-depth security headers:

- `Strict-Transport-Security` (HSTS) — enforces HTTPS
- `X-Frame-Options: DENY` — prevents clickjacking
- `X-Content-Type-Options: nosniff` — prevents MIME sniffing
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` — restricts browser feature access

## Infrastructure

| Component | Provider | Security Posture |
|-----------|----------|-----------------|
| **Web Application** | Vercel | SOC 2 Type 2, ISO 27001, edge network with DDoS protection |
| **Database** | Supabase (PostgreSQL) | SOC 2 Type 2, AES-256 encryption at rest, TLS in transit |
| **Background Worker** | Fly.io | SOC 2 Type 2, Firecracker VM isolation, private networking |
| **AI Model Provider** | Anthropic (Claude) | SOC 2 Type 2, ISO 27001, zero data retention for API |
| **Error Monitoring** | Sentry | SOC 2 Type 2, ISO 27001, HIPAA attestation |
| **Edge Security** | Cloudflare | WAF, rate limiting, bot protection, DDoS mitigation |
| **Payments** | Stripe | PCI DSS Level 1, SOC 2 Type 2 |

## OWASP LLM Top 10 Alignment

| OWASP Category | Mitigation |
|---------------|------------|
| LLM01: Prompt Injection | System prompts isolated from user input; output sanitization via DOMPurify |
| LLM02: Insecure Output Handling | Server-side HTML sanitization; Content Security Policy headers |
| LLM04: Model DoS | Per-tenant rate limits; job queue with bounded concurrency; kill switches |
| LLM06: Sensitive Info Disclosure | RLS tenant isolation; no raw prompt logging; PII scrubbed from error reports |

## Compliance & Trust Links

- [Supabase Security](https://supabase.com/security) — SOC 2 Type 2, encryption, shared responsibility model
- [Vercel Trust Center](https://security.vercel.com/) — SOC 2, ISO 27001, PCI compliance
- [Fly.io Security](https://fly.io/security/) — SOC 2 Type 2, BAA availability
- [Anthropic Trust Portal](https://trust.anthropic.com/) — SOC 2, ISO 27001, HIPAA
- [Sentry Trust Center](https://sentry.io/trust/) — SOC 2, ISO 27001, regional hosting
```

**Step 5: Create content/docs/api/overview.md**

```markdown
---
title: "API Overview"
description: "Authentication, base URL, rate limits, and getting started with the Boots AI API"
section: "api"
order: 1
---

# API Overview

The Boots AI API lets you programmatically create proposals, manage clients, and integrate with your existing tools. API access is available on Professional and Enterprise plans.

## Base URL

```
https://portal.bootsagentai.com/api
```

## Authentication

All API requests require a Bearer token in the Authorization header:

```bash
curl -X GET https://portal.bootsagentai.com/api/proposals \
  -H "Authorization: Bearer YOUR_API_TOKEN"
```

API tokens can be generated from **Settings > API** in the Boots AI dashboard.

## Rate Limits

| Plan | Requests per minute |
|------|-------------------|
| Professional | 60 |
| Enterprise | 300 |

Rate-limited responses return `429 Too Many Requests` with a `Retry-After` header.

## Response Format

All endpoints return JSON. Successful responses use standard HTTP status codes:

| Status | Meaning |
|--------|---------|
| `200` | Success |
| `201` | Created |
| `400` | Bad request — check the error message |
| `401` | Unauthorized — invalid or expired token |
| `404` | Resource not found |
| `429` | Rate limited — retry after the specified interval |
| `500` | Server error — contact support |

## Error Responses

Error responses include a JSON body with an `error` field:

```json
{
  "error": "Proposal not found"
}
```

## Available Endpoints

| Resource | Endpoints |
|----------|-----------|
| [Proposals](/docs/api/proposals) | List, create, read, update, delete proposals |
| [Contracts](/docs/api/contracts) | List, create, read, update, delete contracts |
| [Clients](/docs/api/clients) | List, create, read, update, delete client profiles |
| [Webhooks](/docs/api/webhooks) | Configure event notifications |
```

**Step 6: Commit**

```bash
git add content/docs/
git commit -m "feat(docs): add initial content for all 4 sections"
```

---

### Task 4: Create DocsSidebar Component

A client component that reads the docs navigation structure and renders a grouped sidebar. Follows the same pattern as the settings sidebar (`app/dashboard/settings/layout.tsx`) but with section headers and collapsible groups.

**Files:**
- Create: `components/DocsSidebar.tsx`
- Reference: `app/dashboard/settings/layout.tsx` (existing sidebar pattern)

**Step 1: Create components/DocsSidebar.tsx**

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ChevronRight, Menu, X } from 'lucide-react';

interface DocNavPage {
  slug: string;
  title: string;
}

interface DocNavSection {
  section: string;
  label: string;
  pages: DocNavPage[];
}

interface DocsSidebarProps {
  sections: DocNavSection[];
}

export default function DocsSidebar({ sections }: DocsSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Determine which sections should be expanded (the one containing the active page)
  const activeSectionKey = sections.find((s) =>
    s.pages.some((p) => pathname === `/docs/${p.slug}`)
  )?.section;

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const s of sections) {
      // Expand active section and first section by default
      initial[s.section] = s.section === activeSectionKey || s.section === sections[0]?.section;
    }
    return initial;
  });

  function toggleSection(section: string) {
    setExpanded((prev) => ({ ...prev, [section]: !prev[section] }));
  }

  const sidebar = (
    <nav className="space-y-4">
      {sections.map((group) => (
        <div key={group.section}>
          <button
            onClick={() => toggleSection(group.section)}
            className="flex items-center justify-between w-full text-xs font-semibold uppercase tracking-wider text-gray-400 hover:text-gray-600 transition-colors px-3 py-1"
          >
            {group.label}
            <ChevronRight
              size={14}
              className={`transition-transform ${expanded[group.section] ? 'rotate-90' : ''}`}
            />
          </button>

          {expanded[group.section] && (
            <div className="mt-1 space-y-0.5">
              {group.pages.map((page) => {
                const href = `/docs/${page.slug}`;
                const isActive = pathname === href;
                return (
                  <Link
                    key={page.slug}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className={`block px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                      isActive
                        ? 'bg-[var(--gold)]/10 text-[var(--gold-dark)]'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                    }`}
                  >
                    {page.title}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* Mobile toggle */}
      <div className="lg:hidden mb-4">
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
        >
          {mobileOpen ? <X size={16} /> : <Menu size={16} />}
          {mobileOpen ? 'Close menu' : 'Documentation menu'}
        </button>

        {mobileOpen && (
          <div className="mt-2 p-4 bg-white rounded-xl border border-gray-200 shadow-sm">
            {sidebar}
          </div>
        )}
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:block w-56 shrink-0 sticky top-24 self-start max-h-[calc(100vh-8rem)] overflow-y-auto">
        {sidebar}
      </div>
    </>
  );
}
```

**Step 2: Verify it compiles**

Run: `npx tsc --noEmit 2>&1 | grep DocsSidebar || echo "No errors for DocsSidebar"`

**Step 3: Commit**

```bash
git add components/DocsSidebar.tsx
git commit -m "feat(docs): add DocsSidebar component with collapsible sections"
```

---

### Task 5: Create Docs Pages (Index + Catch-All Slug)

Two page files: the docs index at `/docs` (redirects to the first doc page) and the catch-all at `/docs/[...slug]` (renders any doc with the sidebar).

**Files:**
- Create: `app/dashboard/(public)/docs/page.tsx`
- Create: `app/dashboard/(public)/docs/[...slug]/page.tsx`

**Step 1: Create the docs index page**

Create `app/dashboard/(public)/docs/page.tsx`:

```tsx
import { redirect } from 'next/navigation';
import { getAllDocs } from '@/lib/docs';

export default function DocsIndex() {
  const docs = getAllDocs();
  const first = docs[0];

  if (first) {
    redirect(`/docs/${first.slug}`);
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <h1 className="text-3xl font-bold text-[var(--navy)] mb-4">Documentation</h1>
      <p className="text-gray-500">Documentation is coming soon. Check back shortly!</p>
    </div>
  );
}
```

**Step 2: Create the catch-all docs page**

Create `app/dashboard/(public)/docs/[...slug]/page.tsx`:

Note: This file uses `dangerouslySetInnerHTML` — same pattern as the existing blog at `app/dashboard/(public)/blog/[slug]/page.tsx:71`. Content is from local `.md` files in the repo, not user input.

```tsx
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getAllDocs, getDocBySlug, getDocsBySection } from '@/lib/docs';
import DocsSidebar from '@/components/DocsSidebar';
import type { Metadata } from 'next';

export async function generateStaticParams() {
  return getAllDocs().map((doc) => ({
    slug: doc.slug.split('/'),
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const slugStr = slug.join('/');
  const doc = await getDocBySlug(slugStr);
  if (!doc) return { title: 'Page Not Found' };

  return {
    title: `${doc.title} | Boots AI Docs`,
    description: doc.description,
    openGraph: {
      title: `${doc.title} | Boots AI Docs`,
      description: doc.description,
      url: `https://portal.bootsagentai.com/docs/${slugStr}`,
      type: 'article',
    },
  };
}

export default async function DocPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const slugStr = slug.join('/');
  const doc = await getDocBySlug(slugStr);
  if (!doc) notFound();

  const sections = getDocsBySection();

  // Find prev/next pages for navigation
  const allDocs = getAllDocs();
  const currentIndex = allDocs.findIndex((d) => d.slug === slugStr);
  const prev = currentIndex > 0 ? allDocs[currentIndex - 1] : null;
  const next = currentIndex < allDocs.length - 1 ? allDocs[currentIndex + 1] : null;

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex gap-10">
          <DocsSidebar sections={sections} />

          <article className="flex-1 min-w-0">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8 md:p-10">
              {doc.description && (
                <p className="text-sm text-gray-500 mb-6">{doc.description}</p>
              )}

              <div
                className="prose prose-lg max-w-none
                  prose-headings:text-[var(--navy)] prose-headings:font-bold
                  prose-h1:text-2xl prose-h1:mb-6
                  prose-h2:text-xl prose-h2:mt-10 prose-h2:mb-4
                  prose-h3:text-lg prose-h3:mt-8 prose-h3:mb-3
                  prose-a:text-[var(--teal)] prose-a:no-underline hover:prose-a:text-[var(--gold-dark)]
                  prose-blockquote:border-l-[var(--gold)] prose-blockquote:text-gray-600
                  prose-strong:text-[var(--navy)]
                  prose-code:bg-gray-50 prose-code:text-[var(--navy)] prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-code:font-normal prose-code:before:content-none prose-code:after:content-none
                  prose-pre:bg-[#f8f9fc] prose-pre:border prose-pre:border-gray-200 prose-pre:rounded-xl
                  prose-table:text-sm
                  prose-th:bg-[var(--navy)] prose-th:text-white prose-th:font-semibold prose-th:px-4 prose-th:py-2
                  prose-td:px-4 prose-td:py-2 prose-td:border-b prose-td:border-gray-100"
                dangerouslySetInnerHTML={{ __html: doc.contentHtml }}
              />

              {/* Prev/Next navigation */}
              <div className="mt-12 pt-8 border-t border-gray-200 flex justify-between gap-4">
                {prev ? (
                  <Link
                    href={`/docs/${prev.slug}`}
                    className="group flex-1"
                  >
                    <span className="text-xs font-medium text-gray-400 group-hover:text-gray-600 transition-colors">
                      &larr; Previous
                    </span>
                    <span className="block text-sm font-medium text-[var(--navy)] group-hover:text-[var(--gold-dark)] transition-colors mt-1">
                      {prev.title}
                    </span>
                  </Link>
                ) : <div />}
                {next ? (
                  <Link
                    href={`/docs/${next.slug}`}
                    className="group flex-1 text-right"
                  >
                    <span className="text-xs font-medium text-gray-400 group-hover:text-gray-600 transition-colors">
                      Next &rarr;
                    </span>
                    <span className="block text-sm font-medium text-[var(--navy)] group-hover:text-[var(--gold-dark)] transition-colors mt-1">
                      {next.title}
                    </span>
                  </Link>
                ) : <div />}
              </div>
            </div>

            {/* CTA */}
            <div className="mt-8 text-center">
              <p className="text-gray-500 text-sm mb-3">
                Ready to create AI-powered proposals?
              </p>
              <Link
                href="/signup"
                className="inline-block bg-[var(--gold)] text-[var(--navy)] font-semibold px-6 py-2.5 rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
              >
                Start Free
              </Link>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
```

**Step 3: Verify the page files compile**

Run: `npx tsc --noEmit 2>&1 | grep -E "docs/(page|\\[)" | head -10`
Expected: No errors related to the docs page files.

**Step 4: Commit**

```bash
git add app/dashboard/\(public\)/docs/
git commit -m "feat(docs): add docs index and catch-all slug pages with sidebar"
```

---

### Task 6: Add "Docs" to Marketing Site Navigation

Update the marketing site header and footer in `app/dashboard/(public)/layout.tsx` to include a "Docs" link.

**Files:**
- Modify: `app/dashboard/(public)/layout.tsx`

**Step 1: Add Docs link to desktop nav**

In `app/dashboard/(public)/layout.tsx`, find the desktop nav section (line ~57). After the Blog link (ends at line ~76), add the Docs link before the Log In link (line ~78):

```tsx
            <Link
              href="/docs"
              className={`text-sm font-medium transition-colors ${
                scrolled || isLanding
                  ? 'text-white/70 hover:text-white'
                  : 'text-gray-600 hover:text-[var(--navy)]'
              }`}
            >
              Docs
            </Link>
```

**Step 2: Add Docs link to mobile menu**

In the mobile menu section (starts at line ~109), after the Blog link (line ~115), add:

```tsx
            <Link href="/docs" className="block text-sm font-medium text-white/70 hover:text-white py-2">
              Docs
            </Link>
```

**Step 3: Add Docs link to footer**

In the footer Product column (starts at line ~155), after the Blog `<li>` (lines ~166-170), add:

```tsx
                <li>
                  <Link href="/docs" className="hover:text-white transition-colors">
                    Docs
                  </Link>
                </li>
```

**Step 4: Verify the layout still renders**

Run: `npx tsc --noEmit 2>&1 | grep layout | head -5`
Expected: No new errors.

**Step 5: Commit**

```bash
git add app/dashboard/\(public\)/layout.tsx
git commit -m "feat(docs): add Docs link to marketing header and footer"
```

---

### Task 7: Update Middleware — Add /docs to Public Prefixes

The `/docs` pages should be publicly accessible without authentication, just like `/blog`.

**Files:**
- Modify: `middleware.ts`

**Step 1: Add /docs to PUBLIC_PREFIXES**

In `middleware.ts`, find the `PUBLIC_PREFIXES` array (line ~17). Add `'/docs'` after `'/blog'` (line ~21):

```typescript
const PUBLIC_PREFIXES = [
  '/p/',        // public proposal share links
  '/c/',        // public contract share links
  '/r/',        // public report share links
  '/blog',      // public blog pages
  '/docs',      // public docs pages
  '/auth/',     // auth callbacks
  // ... rest unchanged
];
```

**Step 2: Verify middleware compiles**

Run: `npx tsc --noEmit 2>&1 | grep middleware | head -5`
Expected: No new errors.

**Step 3: Commit**

```bash
git add middleware.ts
git commit -m "feat(docs): add /docs to public prefixes in middleware"
```

---

### Task 8: Convert Enterprise Vendor Risk Content

Convert the existing vendor risk review markdown from `docs/enterprise-readiness/enterprisereadiness-proposals.md` into a docs page.

**Files:**
- Create: `content/docs/enterprise/vendor-risk.md`
- Reference: `docs/enterprise-readiness/enterprisereadiness-proposals.md` (source content — 249 lines)

**Step 1: Create content/docs/enterprise/vendor-risk.md**

Add YAML frontmatter at the top, then the body content from the source file starting at `## Executive summary`. Remove the original H1 heading (replaced by frontmatter title). Keep everything else including the Mermaid architecture diagram, vendor analysis tables, OWASP mapping, and source URLs:

```markdown
---
title: "Vendor Risk Review"
description: "Infrastructure vendor survivability, compliance posture, and replacement risk analysis"
section: "enterprise"
order: 2
---

# Vendor Risk Review

This document evaluates the survivability, compliance posture, and replacement risk of every infrastructure vendor in the Boots AI stack — for security reviewers, CTOs, and procurement teams.
```

Then copy the rest of the body content from `docs/enterprise-readiness/enterprisereadiness-proposals.md`, starting from `## Executive summary` through to the end of the file (the Sources section at line 249). Do NOT modify the body content — keep it as-is.

**Step 2: Verify the file has valid frontmatter**

Run: `head -6 content/docs/enterprise/vendor-risk.md`
Expected: Shows the YAML frontmatter with title, description, section, order.

**Step 3: Commit**

```bash
git add content/docs/enterprise/vendor-risk.md
git commit -m "feat(docs): convert vendor risk review to docs page"
```

---

### Task 9: Add More Getting Started Content

Add the quickstart guide and brain training guide — the most important pages for converting prospects.

**Files:**
- Create: `content/docs/getting-started/quickstart.md`
- Create: `content/docs/getting-started/train-the-brain.md`

**Step 1: Create content/docs/getting-started/quickstart.md**

```markdown
---
title: "Quick Start"
description: "Create your first AI-generated proposal in under 5 minutes"
section: "getting-started"
order: 2
---

# Quick Start

Go from zero to a professional proposal in 5 minutes.

## Step 1: Create Your Account

1. Go to [bootsagentai.com/signup](/signup) and create a free account
2. Verify your email address
3. Complete the onboarding flow — tell Boots AI about your business

## Step 2: Train Your Brain

The Brain is how Boots AI learns about your business. During onboarding, you'll be asked to add:

- **Your services** — What you offer and typical pricing
- **Your voice** — How you write (formal, casual, technical)
- **Case studies** — Past wins that AI can reference in proposals

You can always update these later in [Brain Settings](/docs/getting-started/train-the-brain).

## Step 3: Create Your First Proposal

From the dashboard, click **New Proposal** and choose a method:

- **Chat** — Describe the client and project in a conversation
- **Notes** — Paste meeting notes or an RFP
- **Agent** — Give a brief and let AI research and generate

Boots AI will generate a professional proposal with:
- Service descriptions pulled from your catalog
- Pricing based on your rate card
- Your brand voice and tone
- A structured layout ready to share

## Step 4: Review and Send

1. Review the generated proposal in the editor
2. Make any adjustments — pricing, scope, wording
3. Click **Share** to generate a tracking link
4. Send the link to your client

## Step 5: Track Engagement

Once shared, you can see:
- When the client opens the proposal
- How long they spend reading
- Whether they return for a second look

Use this intelligence to time your follow-up perfectly.

## What's Next

- [Creating Proposals](/docs/getting-started/creating-proposals) — Deep dive into all three creation methods
- [Managing Clients](/docs/getting-started/managing-clients) — Build client profiles for smarter proposals
- [Contracts](/docs/getting-started/contracts) — Turn accepted proposals into contracts
```

**Step 2: Create content/docs/getting-started/train-the-brain.md**

```markdown
---
title: "Train the Brain"
description: "How to add services, pricing, voice, and case studies to improve proposal quality"
section: "getting-started"
order: 3
---

# Train the Brain

The Brain is Boots AI's knowledge base about your business. The more you train it, the better your proposals become.

## What the Brain Learns

### Services & Pricing

Add your service catalog so proposals include accurate descriptions and pricing:

- **Service name** — e.g., "Website Redesign", "Monthly SEO Retainer"
- **Description** — What's included, typical deliverables
- **Pricing** — Fixed fee, hourly rate, or range
- **Category** — Group related services together

### Brand Voice

Tell Boots AI how you write:

- **Tone** — Professional, friendly, technical, consultative
- **Sample text** — Paste examples of your best proposal writing
- **Terminology** — Industry terms you use, phrases to avoid

### Case Studies

Add past wins that AI can reference:

- **Client name** — Or anonymized ("Fortune 500 retailer")
- **Challenge** — What the client needed
- **Solution** — What you delivered
- **Result** — Measurable outcomes

## Accessing Brain Settings

Navigate to **Settings > Brain** from the dashboard sidebar, or visit [Brain Settings](/settings/brain) directly.

## Tips for Better Proposals

1. **Be specific with pricing** — Ranges work, but exact numbers produce better proposals
2. **Add at least 3 case studies** — AI uses these to add credibility to proposals
3. **Update regularly** — Add new services and wins as your business grows
4. **Include your differentiators** — What makes you different from competitors
```

**Step 3: Commit**

```bash
git add content/docs/getting-started/quickstart.md content/docs/getting-started/train-the-brain.md
git commit -m "feat(docs): add quickstart and brain training guides"
```

---

### Task 10: Create public/docs/images Directory

Set up the image directory for future screenshots. Add a placeholder so git tracks the directory.

**Step 1: Create the directory**

Run: `mkdir -p public/docs/images`

**Step 2: Add .gitkeep**

Run: `touch public/docs/images/.gitkeep`

**Step 3: Commit**

```bash
git add public/docs/images/.gitkeep
git commit -m "feat(docs): add public/docs/images directory for documentation screenshots"
```

---

### Task 11: Local Smoke Test

Verify the entire docs section works end-to-end locally.

**Step 1: Run typecheck**

Run: `npx tsc --noEmit 2>&1 | tail -20`
Expected: No errors related to docs files.

**Step 2: Run the dev server**

Run: `npm run dev`

**Step 3: Verify these URLs work in the browser**

- `http://localhost:3000/docs` — Should redirect to first doc page (welcome)
- `http://localhost:3000/docs/getting-started/welcome` — Should show welcome page with sidebar
- `http://localhost:3000/docs/getting-started/quickstart` — Should show quickstart guide
- `http://localhost:3000/docs/enterprise/security` — Should show security architecture with tables
- `http://localhost:3000/docs/api/overview` — Should show API overview with tables and code blocks
- `http://localhost:3000/docs/enterprise/vendor-risk` — Should show vendor risk review

**Step 4: Verify navigation**

- Sidebar should show 4 sections with correct labels
- Active page should be highlighted with gold tint
- Sections should expand/collapse on click
- Prev/Next links at bottom of each page should work
- "Docs" link in header should be visible (desktop and mobile)
- "Docs" link in footer Product column should work

**Step 5: Verify mobile**

- Resize browser to mobile width
- Sidebar should collapse to a "Documentation menu" button
- Tapping the button should show/hide the sidebar
- Tapping a link should close the mobile sidebar

**Step 6: Stop dev server and run build**

Run: `npm run build 2>&1 | tail -30`
Expected: Build succeeds. Docs pages should appear in the static generation output.

---

### Task 12: Final Commit and PR

**Step 1: Run full CI checks**

```bash
npm run lint && npx tsc --noEmit && npm test
```
Expected: All pass.

**Step 2: Push and create PR**

```bash
git push origin HEAD
```

Create PR targeting `main` with:
- Title: "feat: add /docs section with enterprise documentation"
- Body summarizing:
  - New `/docs` route with sidebar navigation
  - 4 content sections: Getting Started, Platform, Enterprise, API Reference
  - 7 initial doc pages including converted enterprise content
  - `lib/docs.ts` utility mirroring blog pattern
  - Docs link added to marketing nav
  - `/docs` added to public middleware prefixes
  - Mobile-responsive sidebar
