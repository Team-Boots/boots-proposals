# Docs Section — Design

## Goal

Add a professional docs section at `/docs` that serves as a credibility signal for prospects — enterprise-grade documentation like Supabase/Stripe, matching the portal's visual style (navy, gold, white cards, light gray background). Not a developer dark theme — this is for consultants and freelancers.

## Architecture

MDX files in `content/docs/`, rendered at `/docs` and `/docs/[...slug]`. Same pattern as existing blog (`content/blog/` → `/blog/[slug]`). Sidebar navigation on the left, content on the right.

**Navigation:** Add "Docs" to the marketing site header between "Blog" and "Log In".

## Content Structure

### Getting Started (Guides)
Convert prospects → users. Practical walkthroughs with screenshots.

- `welcome.md` — What is Boots AI, who it's for, 30-second overview
- `quickstart.md` — Sign up → create first proposal → share it (5-min walkthrough)
- `train-the-brain.md` — How to add services, pricing, voice, case studies
- `creating-proposals.md` — Chat to Proposal, Notes to Proposal, Agent to Proposal
- `managing-clients.md` — Client profiles, activity history, intelligence
- `contracts.md` — Creating, sending, tracking contracts
- `sharing-and-tracking.md` — Public links, analytics, view tracking
- `billing-and-plans.md` — Free vs Starter vs Professional, upgrading

### Platform (Concepts)
How the product works under the hood — builds trust.

- `how-it-works.md` — Architecture overview (AI generates, you refine, client sees)
- `ai-brain.md` — What the Brain learns, how it improves proposals over time
- `team-collaboration.md` — Roles, permissions, multi-user orgs

### Enterprise
Credibility content for CTOs, procurement, and security reviewers. Sourced from existing `docs/enterprise-readiness/` content.

- `security.md` — Enterprise Security & Audit Architecture (convert from existing HTML)
- `vendor-risk.md` — Vendor Risk Review (convert from existing markdown)
- `compliance.md` — SOC 2 readiness, data isolation, OWASP LLM Top 10 mapping
- `infrastructure.md` — Architecture diagram, deployment regions, vendor trust links

### API Reference
Developer credibility signal. Maps to "API access" on Professional/Enterprise tiers.

- `api-overview.md` — Authentication, base URL, rate limits
- `api-proposals.md` — CRUD endpoints for proposals
- `api-contracts.md` — CRUD endpoints for contracts
- `api-clients.md` — CRUD endpoints for clients
- `api-webhooks.md` — Webhook events and payloads

## Visual Design

- **Sidebar:** Left-side, grouped by section (Getting Started, Platform, Enterprise, API Reference). Expandable page links under each section header.
- **Content area:** White card on light gray background, matching portal style.
- **Code blocks:** Light theme with navy syntax highlighting (not dark terminal).
- **Images:** Screenshots stored in `public/docs/images/`, referenced in markdown as `![alt](/docs/images/filename.png)`.
- **Mobile:** Sidebar collapses to hamburger/dropdown.
- **Typography:** Same sans-serif as portal. Clean, approachable, professional.

## Frontmatter Schema

Each markdown file has:

```yaml
---
title: "Creating Proposals"
description: "Learn three ways to create proposals with Boots AI"
section: "getting-started"    # getting-started | platform | enterprise | api
order: 4                      # sort order within section
---
```

## How Damara Manages It

1. Open any markdown file in `content/docs/` via GitHub web editor
2. Edit content (simple markdown — headings, bold, links, images)
3. Add screenshots by uploading to `public/docs/images/` via GitHub
4. Commit → Vercel auto-deploys → live in ~60 seconds
5. To add a new page: create a new `.md` file with frontmatter, it auto-appears in sidebar

## Existing Content to Convert

- `docs/enterprise-readiness/enterprisereadiness-proposals.md` → `content/docs/enterprise/vendor-risk.md`
- `docs/enterprise-readiness/Enterprise Security & Audit Architecture.html` → `content/docs/enterprise/security.md` (extract content from HTML, convert to markdown)
- Any other HTML playbooks Damara has → convert to markdown, add to appropriate section

## Technical Implementation Notes

- Reuse the blog's markdown rendering pipeline (`lib/blog.ts` pattern) — adapt for docs
- Add `remark-gfm` for tables if not already present
- Add syntax highlighting for API reference code blocks (`rehype-pretty-code` or similar)
- Sidebar component reads frontmatter `section` and `order` to build nav tree
- Active page highlighted in sidebar, sections collapsible

## Success Criteria

- `/docs` accessible from marketing site nav
- Sidebar navigation with 4 sections
- At least 4 pages of real content (quickstart, security, vendor-risk, api-overview)
- Screenshots render correctly
- Mobile-responsive sidebar
- Damara can add/edit pages via GitHub web editor without terminal
- Enterprise section converts existing HTML/markdown content
- Matches portal visual style (navy, gold, white cards)
