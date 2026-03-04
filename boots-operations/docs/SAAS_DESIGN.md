# SaaS UI/UX Design Specification

> Design document for transforming boots-proposals from a single-tenant admin portal into a multi-tenant SaaS product.

---

## Table of Contents

1. [Design Principles](#1-design-principles)
2. [Component Design System](#2-component-design-system)
3. [Public Landing Page](#3-public-landing-page)
4. [Signup and Onboarding Flow](#4-signup-and-onboarding-flow)
5. [Dashboard Redesign](#5-dashboard-redesign)
6. [Settings Pages](#6-settings-pages)
7. [Responsive and Mobile Strategy](#7-responsive-and-mobile-strategy)
8. [Navigation Architecture](#8-navigation-architecture)
9. [Migration Notes](#9-migration-notes)

---

## 1. Design Principles

### Evolution, Not Revolution

The existing portal has a strong dark-mode aesthetic (navy background, gold accents, white text) and proven editor UX (hero creation states, drag-and-drop, AI generation tools, tab-based editing). The SaaS transformation preserves this DNA while adding:

- **Public-facing pages** (landing, pricing) that use a light theme to maximize conversion
- **Multi-tenant dashboard** replacing the flat tab header
- **Onboarding flow** for self-service signup
- **Settings architecture** for org, team, and billing management

### Key Decisions

| Decision | Rationale |
|---|---|
| Light theme for public pages, dark theme for app | Public pages need warmth and trust. The app's dark theme is already polished and familiar to users. |
| Sidebar nav replacing top tabs | Sidebar scales better with more sections (settings, team, billing) and works well on both desktop and tablet. |
| Persistent org context | Org logo + name always visible in sidebar header so users know which workspace they're in. |
| Keep existing editor UX intact | ProposalEditor and ContractEditor are mature. Wrap them in the new layout, don't rewrite them. |

---

## 2. Component Design System

### 2.1 Color System

#### Light Theme (Public Pages)

```css
:root {
  --bg-primary: #FFFFFF;
  --bg-secondary: #F8FAFC;       /* slate-50 */
  --bg-tertiary: #F1F5F9;        /* slate-100 */
  --text-primary: #0F172A;       /* slate-900 */
  --text-secondary: #475569;     /* slate-600 */
  --text-tertiary: #94A3B8;      /* slate-400 */
  --border: #E2E8F0;             /* slate-200 */
  --border-hover: #CBD5E1;       /* slate-300 */
}
```

#### Dark Theme (App / Dashboard)

Retain existing CSS variables:

```css
:root {
  --navy: #0D1521;
  --gold: #F7B844;
  --gold-dark: #D49A2A;
  --teal: #4ECDC4;
  --coral: #FF6B6B;
}
```

Extended palette for the dashboard:

```css
:root {
  --navy-light: #1A2332;         /* card backgrounds, sidebar */
  --navy-lighter: #243044;       /* hover states, elevated surfaces */
  --surface: #141D2B;            /* slightly lighter than navy for content areas */
  --success: #22C55E;            /* green-500 */
  --warning: #F59E0B;            /* amber-500 */
  --info: #3B82F6;               /* blue-500 */
}
```

#### Accent Usage

| Element | Color | Usage |
|---|---|---|
| Primary CTA | `--gold` (#F7B844) | Buttons, active tabs, links |
| Secondary CTA | `--teal` (#4ECDC4) | Secondary actions, success states |
| Destructive | `--coral` (#FF6B6B) | Delete, cancel, errors |
| Informational | `--info` (#3B82F6) | Badge counts, info states |
| Surface elevation | `white/5`, `white/10` | Cards on dark bg (already used) |

### 2.2 Typography

Use Inter (already loaded via Google Fonts).

| Role | Size | Weight | Tailwind |
|---|---|---|---|
| Page title | 30px / 1.875rem | 800 (extrabold) | `text-3xl font-extrabold` |
| Section heading | 24px / 1.5rem | 700 (bold) | `text-2xl font-bold` |
| Card title | 18px / 1.125rem | 600 (semibold) | `text-lg font-semibold` |
| Body | 14px / 0.875rem | 400 (normal) | `text-sm` |
| Label | 12px / 0.75rem | 600 (semibold) | `text-xs font-semibold uppercase tracking-wider` |
| Caption | 12px / 0.75rem | 400 (normal) | `text-xs text-white/50` |

The existing `labelClass` pattern (`text-xs font-semibold text-white/50 uppercase tracking-wider mb-1`) is already well-designed. Keep it.

### 2.3 Spacing System

Use Tailwind's default 4px grid. Key values used throughout:

| Context | Value | Tailwind |
|---|---|---|
| Inline element gap | 8px | `gap-2` |
| Card padding | 16px-24px | `p-4` to `p-6` |
| Section spacing | 24px-32px | `space-y-6` to `space-y-8` |
| Page padding | 24px (mobile), 32px (desktop) | `px-6 lg:px-8` |
| Sidebar width | 256px | `w-64` |
| Max content width | 1280px | `max-w-7xl` |

### 2.4 Component Patterns

#### Buttons

```
Primary:    bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)]
Secondary:  bg-white/10 text-white rounded-lg hover:bg-white/20
Ghost:      text-white/50 hover:text-white hover:bg-white/5 rounded-lg
Danger:     bg-[var(--coral)]/10 text-[var(--coral)] rounded-lg hover:bg-[var(--coral)]/20
```

Sizes:
- **sm**: `px-3 py-1.5 text-xs`
- **md** (default): `px-4 py-2 text-sm`
- **lg**: `px-6 py-3 text-base`

#### Cards

```
Dark card:  bg-white/5 border border-white/10 rounded-xl p-6 hover:border-white/20 transition-colors
Light card: bg-white border border-slate-200 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow
```

#### Form Inputs

Keep the existing pattern:

```
bg-white/5 border border-white/10 rounded-lg text-white text-sm
placeholder:text-white/20 focus:outline-none focus:border-[var(--gold)]/50
```

#### Modals

```
Overlay:    fixed inset-0 z-50 bg-black/60 backdrop-blur-sm
Dialog:     bg-[var(--navy-light)] border border-white/10 rounded-2xl p-6 max-w-md w-full mx-4
            shadow-2xl shadow-black/50
Header:     text-white font-bold text-lg mb-4
Footer:     flex gap-3 justify-end mt-6 pt-4 border-t border-white/10
```

#### Tables

```
Header row: bg-white/5 text-xs font-semibold text-white/50 uppercase tracking-wider
Body row:   border-b border-white/5 hover:bg-white/5 transition-colors
Cell:       px-4 py-3 text-sm text-white/80
```

#### Badges / Status Pills

```
Draft:      bg-white/10 text-white/50 px-2 py-0.5 rounded-full text-xs font-medium
Published:  bg-[var(--teal)]/10 text-[var(--teal)] px-2 py-0.5 rounded-full text-xs font-medium
Signed:     bg-[var(--gold)]/10 text-[var(--gold)] px-2 py-0.5 rounded-full text-xs font-medium
Overdue:    bg-[var(--coral)]/10 text-[var(--coral)] px-2 py-0.5 rounded-full text-xs font-medium
```

---

## 3. Public Landing Page

The landing page lives at `/` for unauthenticated users. Authenticated users hitting `/` get redirected to `/dashboard`.

### 3.1 Page Structure

```
[Sticky Nav]
[Hero Section]
[Social Proof Bar]
[Feature Highlights]
[How It Works]
[Pricing Section]
[Testimonials]
[FAQ]
[Final CTA]
[Footer]
```

### 3.2 Sticky Navigation

```
Layout: max-w-7xl mx-auto px-6 py-4 flex items-center justify-between
Left:   Logo + "ProposalKit" wordmark
Center: nav links (Features, Pricing, FAQ) - hidden on mobile
Right:  "Log in" (ghost) + "Start Free" (primary CTA)
```

Background: `bg-white/80 backdrop-blur-lg border-b border-slate-200/50` (transparent on scroll-top, solidifies on scroll).

Mobile: hamburger menu icon on right, opens a slide-down panel with nav links and CTAs.

### 3.3 Hero Section

**Goal**: Communicate value prop in under 5 seconds. Optimize for "I get it, let me try."

```
Container: bg-gradient-to-b from-slate-50 to-white py-24 lg:py-32
Layout:    max-w-4xl mx-auto text-center px-6

Headline:  "Turn Meeting Notes Into Polished Proposals"
           text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900
           leading-tight tracking-tight

Subhead:   "Upload a document or paste your notes. AI generates a
           professional proposal or contract in 60 seconds. Send it
           to your client with one click."
           text-lg sm:text-xl text-slate-600 mt-6 max-w-2xl mx-auto

CTA Row:   flex gap-4 justify-center mt-10
           [Start Free - no card required] (primary, lg)
           [See it in action ->] (ghost with arrow, scrolls to demo video)

Trust:     mt-8 flex items-center gap-6 justify-center text-sm text-slate-400
           "No credit card" | "Free forever plan" | "Setup in 2 minutes"
```

Below the text hero: a large browser-frame mockup screenshot showing the ProposalEditor hero state (the drag-and-drop file upload screen). Use a `rounded-xl shadow-2xl border border-slate-200` frame. Optionally animate it with a subtle float.

```
<div className="mt-16 max-w-5xl mx-auto px-6">
  <div className="rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
    <div className="bg-slate-100 px-4 py-2 flex gap-2">
      <div className="w-3 h-3 rounded-full bg-red-400" />
      <div className="w-3 h-3 rounded-full bg-yellow-400" />
      <div className="w-3 h-3 rounded-full bg-green-400" />
    </div>
    <img src="/screenshots/editor-hero.png" alt="ProposalKit editor" className="w-full" />
  </div>
</div>
```

### 3.4 Social Proof Bar

Immediately below hero. Thin strip showing trust signals.

```
Container: bg-slate-50 border-y border-slate-100 py-8
Layout:    max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-8 lg:gap-16

Content:   Grayscale logos of 4-6 recognizable company types or
           "Trusted by 500+ agencies" counter
           text-sm text-slate-400 font-medium
```

Early stage (pre-customers): Use "Built for" labels instead: "Agencies", "Freelancers", "Consultants", "SaaS Companies" with simple icons.

### 3.5 Feature Highlights

Three columns on desktop, stacked on mobile.

```
Container: py-24 px-6 max-w-7xl mx-auto
Heading:   "Everything you need to close deals faster"
           text-3xl font-bold text-slate-900 text-center mb-4
Subhead:   text-lg text-slate-500 text-center max-w-2xl mx-auto mb-16

Grid:      grid md:grid-cols-3 gap-8

Feature Card:
  bg-white border border-slate-200 rounded-xl p-8 hover:shadow-lg transition-shadow
  Icon:    w-12 h-12 rounded-xl bg-gold/10 flex items-center justify-center mb-4
           <LucideIcon className="text-gold" size={24} />
  Title:   text-lg font-semibold text-slate-900 mb-2
  Body:    text-sm text-slate-500 leading-relaxed
```

**Features to highlight**:

1. **AI Proposal Generation** (Sparkles icon)
   "Upload a PDF, paste meeting notes, or drop in a README. AI drafts a complete, branded proposal in under 60 seconds."

2. **Contract Builder** (FileText icon)
   "Generate service agreements from scope notes. IP terms, payment schedules, and legal clauses built in."

3. **One-Click Publishing** (Globe icon)
   "Publish proposals and contracts to a shareable link. Track views in real time. Know exactly when your client opens it."

4. **White-Label Branding** (Palette icon)
   "Your logo, your colors, your domain. Proposals look like they came from your company, not a tool."

5. **Template Library** (BookmarkPlus icon)
   "Save your best proposals as templates. Reuse, customize, and iterate faster every time."

6. **Team Collaboration** (Users icon)
   "Invite your team. Assign proposals. Manage clients together."

### 3.6 How It Works

Visual 3-step flow.

```
Container: bg-slate-50 py-24 px-6
Heading:   "From notes to proposal in three steps"
           text-3xl font-bold text-slate-900 text-center mb-16

Steps:     max-w-4xl mx-auto grid md:grid-cols-3 gap-12 relative

Step:
  Number:  w-10 h-10 rounded-full bg-gold text-navy font-bold flex items-center
           justify-center text-lg mb-4
  Title:   text-lg font-semibold text-slate-900 mb-2
  Body:    text-sm text-slate-500

  1. "Upload or Paste" - "Drop a PDF, paste meeting notes, or start from a template."
  2. "AI Does the Work" - "Our AI structures your content into a polished, professional document."
  3. "Publish & Track" - "Send a shareable link. See when your client views it."

Connector: On md+, draw a dashed line between step circles using
           a pseudo-element or SVG. border-dashed border-t-2 border-slate-200
```

### 3.7 Pricing Section

```
Container: py-24 px-6 max-w-7xl mx-auto
Heading:   "Simple, transparent pricing"
Subhead:   "Start free. Upgrade when you're ready."

Grid:      grid md:grid-cols-3 gap-8 max-w-5xl mx-auto
```

**Tier Cards**:

| | Free | Pro | Business |
|---|---|---|---|
| Price | $0/mo | $29/mo | $79/mo |
| Proposals | 3/month | Unlimited | Unlimited |
| Contracts | 1/month | Unlimited | Unlimited |
| AI generations | 5/month | 50/month | Unlimited |
| Team members | 1 | 3 | 10 |
| Custom branding | - | Yes | Yes |
| Custom domain | - | - | Yes |
| Priority support | - | - | Yes |
| Template library | 3 templates | Unlimited | Unlimited |
| View analytics | Basic | Full | Full + exports |

**Card structure**:

```
Default card:
  bg-white border border-slate-200 rounded-2xl p-8

Featured card (Pro):
  bg-white border-2 border-gold rounded-2xl p-8 shadow-lg relative
  Badge: absolute -top-4 left-1/2 -translate-x-1/2
         bg-gold text-navy text-xs font-bold px-3 py-1 rounded-full
         "Most Popular"

Tier name:   text-lg font-bold text-slate-900
Price:       text-4xl font-extrabold text-slate-900 mt-2
             <span className="text-base font-normal text-slate-400">/month</span>
Feature list: mt-6 space-y-3
             Each: flex gap-2 text-sm text-slate-600
             <Check size={16} className="text-teal mt-0.5 flex-shrink-0" />
CTA:         mt-8 w-full py-3 rounded-lg text-center font-bold text-sm
             Free: bg-slate-100 text-slate-700 hover:bg-slate-200
             Pro:  bg-gold text-navy hover:bg-gold-dark
             Biz:  bg-slate-900 text-white hover:bg-slate-800
```

**Enterprise**: Below the grid, a simple banner:
```
bg-slate-50 border border-slate-200 rounded-2xl p-8 mt-8 flex items-center justify-between
"Need more?" text-lg font-bold + "Custom plans for agencies with 10+ seats."
[Contact Sales] button (secondary)
```

### 3.8 Testimonials

Minimal for launch. 2-3 quote cards in a row.

```
Container: bg-slate-50 py-24 px-6
Grid:      max-w-5xl mx-auto grid md:grid-cols-3 gap-8

Card:      bg-white border border-slate-200 rounded-xl p-6
Quote:     text-sm text-slate-600 italic leading-relaxed mb-4
           Prefix with a large gold quotation mark icon
Author:    flex items-center gap-3
           Avatar (w-10 h-10 rounded-full bg-slate-200)
           Name: text-sm font-semibold text-slate-900
           Role: text-xs text-slate-400
```

### 3.9 FAQ

Accordion-style, 6-8 questions.

```
Container: py-24 px-6 max-w-3xl mx-auto
Heading:   "Frequently asked questions" text-3xl font-bold text-center mb-12

Item:      border-b border-slate-200 py-4
Question:  flex items-center justify-between cursor-pointer
           text-base font-semibold text-slate-900
           <ChevronDown> icon that rotates on open
Answer:    text-sm text-slate-500 mt-3 pb-2 (shown/hidden with transition)
```

**Questions**:
1. "Can I try it before paying?" -- Free tier, no card.
2. "Can I use my own branding?" -- Pro+ gets white-label.
3. "Is my data secure?" -- SOC2 aspirations, encryption, isolation.
4. "Can I export to PDF?" -- Yes, all proposals/contracts.
5. "Do you support e-signatures?" -- Roadmap item, currently publish-to-link.
6. "What happens if I downgrade?" -- Graceful, read-only access to excess docs.

### 3.10 Final CTA

```
Container: bg-navy py-24 px-6 text-center
Heading:   "Ready to close deals faster?"
           text-3xl font-bold text-white mb-4
Subhead:   "Join hundreds of agencies creating proposals in seconds."
           text-lg text-white/60 mb-8
CTA:       bg-gold text-navy font-bold px-8 py-4 rounded-xl text-lg
           hover:bg-gold-dark transition-colors
           "Start Free -- No Credit Card"
```

### 3.11 Footer

```
Container: bg-slate-900 text-slate-400 py-16 px-6
Layout:    max-w-7xl mx-auto grid md:grid-cols-4 gap-8

Col 1:     Logo + tagline + social icons
Col 2:     Product: Features, Pricing, Changelog, Roadmap
Col 3:     Company: About, Blog, Careers, Contact
Col 4:     Legal: Terms of Service, Privacy Policy, DPA, Security

Bottom:    border-t border-slate-800 mt-12 pt-6
           "Copyright 2026 ProposalKit. All rights reserved."
           text-xs text-slate-500
```

---

## 4. Signup and Onboarding Flow

### 4.1 Signup Page (`/signup`)

```
Layout:    split-screen on lg+
Left half: bg-navy, large testimonial quote or product screenshot, decorative gradient
Right half: bg-white, signup form centered

Mobile:    full-width white form, decorative element hidden
```

**Form fields**:

```
Heading:     "Create your account"
             text-2xl font-bold text-slate-900 mb-2
Subhead:     "Free forever. No credit card required."
             text-sm text-slate-500 mb-8

Fields:
  - Full name (text)
  - Work email (email)
  - Password (password, with strength meter)

Divider:     "or" with horizontal rules

OAuth:       [Continue with Google] (full-width button, outlined)

Submit:      [Create Account] bg-gold text-navy font-bold w-full py-3 rounded-lg

Footer:      "Already have an account? Log in"
             text-sm text-slate-500 + link

Legal:       "By signing up you agree to our Terms of Service and Privacy Policy"
             text-xs text-slate-400 mt-4
```

### 4.2 Login Page (`/login`) Upgrade

Replace the current single-password form with:

```
Same split-screen layout as signup

Fields:
  - Email (email)
  - Password (password)
  - "Forgot password?" link

OAuth:     [Continue with Google]
Submit:    [Sign In] bg-gold text-navy font-bold
Footer:    "Don't have an account? Start free"
```

### 4.3 Onboarding Wizard (`/onboarding`)

Multi-step wizard shown once after first signup. Skippable but encouraged.

**Progress indicator**: horizontal stepper at top.

```
Container: min-h-screen bg-navy flex flex-col
Stepper:   max-w-2xl mx-auto pt-8 px-6
           flex items-center gap-2
           Each step: w-8 h-8 rounded-full
             Done:    bg-gold text-navy font-bold
             Active:  bg-gold/20 border-2 border-gold text-gold
             Future:  bg-white/10 text-white/30
           Connector line between circles: border-t border-white/10

Content:   flex-1 flex items-center justify-center px-6
Card:      bg-white/5 border border-white/10 rounded-2xl p-8 max-w-lg w-full
```

**Step 1: Organization Setup**

```
Heading:   "Set up your workspace"
Subhead:   "This info appears on your proposals and contracts."

Fields:
  - Organization name (text, required)
  - Logo upload (drag-and-drop zone, reuse existing pattern, 120x120 preview)
  - Primary brand color (color picker input, defaults to #F7B844)
  - Industry (select: Agency, Consultancy, Freelancer, SaaS, Other)

Buttons:   [Skip for now] (ghost) + [Continue ->] (primary)
```

**Step 2: Create First Proposal**

```
Heading:   "Let's create your first proposal"
Subhead:   "See the magic in action. Upload a document or type some notes."

Content:   Reuse the ProposalEditor hero state UI (file drop zone + meeting notes option)
           This is the existing showHero state from ProposalEditor, embedded here.
           On success, proposal is saved and user proceeds to step 3.

Alt:       [Use a sample proposal] button that loads a demo template
           [Skip] ghost link
```

**Step 3: Invite Team (Optional)**

```
Heading:   "Invite your team"
Subhead:   "Collaboration is better together. You can always do this later."

Fields:
  - Email input with [Send Invite] button
  - List of sent invites with status badges
  - Role selector (Admin / Member) dropdown next to each email

Buttons:   [Skip for now] (ghost) + [Go to Dashboard ->] (primary)
```

**Step 4: Complete**

```
Heading:   "You're all set!"
Subhead:   "Your workspace is ready. Start creating."

Celebration: subtle confetti animation or checkmark animation

Quick links:
  - [Create a Proposal] -> /new
  - [Create a Contract] -> /contracts/new
  - [Go to Dashboard] -> /dashboard

Auto-redirect to /dashboard after 5 seconds if no click.
```

---

## 5. Dashboard Redesign

### 5.1 Layout Architecture

Replace the current `PortalHeader` tab navigation with a persistent sidebar layout.

```
+------------------+----------------------------------------------+
|                  |  Top Bar (breadcrumb + user menu)             |
|    Sidebar       +----------------------------------------------+
|    (fixed)       |                                              |
|    w-64          |  Page Content                                |
|                  |  (scrollable, padded)                        |
|                  |                                              |
|                  |                                              |
+------------------+----------------------------------------------+
```

### 5.2 Sidebar

```
Container: w-64 bg-[var(--navy-light)] border-r border-white/10
           fixed left-0 top-0 bottom-0 flex flex-col

Org Header (top):
  px-4 py-5 border-b border-white/10
  flex items-center gap-3
  <OrgLogo> w-9 h-9 rounded-lg object-cover
  <div>
    <p className="text-sm font-bold text-white truncate">Org Name</p>
    <p className="text-xs text-white/40">Free Plan</p>
  </div>
  <ChevronDown> for org switcher dropdown (future: multi-org)

Nav Section:
  px-3 py-4 flex-1 overflow-y-auto space-y-1

  Nav Item:
    flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors
    Active:  bg-white/10 text-white font-semibold
    Default: text-white/50 hover:text-white hover:bg-white/5

  Items:
    - Dashboard       (LayoutDashboard icon)
    - Proposals       (FileText icon) + badge count for drafts
    - Contracts       (FileSignature icon)
    - Clients         (Users icon)
    - Templates       (BookmarkPlus icon)
    - Reports         (BarChart3 icon)

  Separator: border-t border-white/10 my-3

    - Settings        (Settings icon)

Bottom:
  px-4 py-4 border-t border-white/10
  User avatar (w-8 h-8 rounded-full) + name + role
  Click opens user menu: Account, Sign out
```

### 5.3 Top Bar

```
Container: h-14 bg-[var(--navy)] border-b border-white/10
           flex items-center justify-between px-6
           sticky top-0 z-30

Left:      Breadcrumb
           text-sm text-white/40
           "Dashboard" or "Proposals > Edit: Project Name"

Right:     flex items-center gap-3
           [+ New Proposal] primary CTA button (sm)
           Notification bell icon (future)
           User avatar dropdown
```

### 5.4 Dashboard Home (`/dashboard`)

**Layout**: max-w-6xl mx-auto px-6 py-8

#### Overview Cards Row

```
Grid: grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8

Card:
  bg-white/5 border border-white/10 rounded-xl p-5
  <div className="flex items-center justify-between mb-3">
    <span className="text-xs font-semibold text-white/40 uppercase tracking-wider">Label</span>
    <Icon size={16} className="text-white/20" />
  </div>
  <p className="text-2xl font-bold text-white">Value</p>
  <p className="text-xs text-white/30 mt-1">Subtext</p>

Cards:
  1. Active Proposals  | count | "X published this month" (FileText, gold accent border-l)
  2. Pending Contracts  | count | "X awaiting signature"  (FileSignature, teal accent)
  3. Total Clients      | count | "+X this month"          (Users, info accent)
  4. Proposal Views     | count | "Last 30 days"           (Eye, gold accent)
```

#### Quick Actions

```
flex gap-3 mb-8

[+ New Proposal]  bg-gold text-navy font-bold px-4 py-2.5 rounded-lg
[+ New Contract]  bg-white/10 text-white font-bold px-4 py-2.5 rounded-lg
[+ New Client]    bg-white/10 text-white font-bold px-4 py-2.5 rounded-lg
```

#### Two-Column Layout

```
grid lg:grid-cols-3 gap-6

Left column (lg:col-span-2):
  Recent Proposals table
  ┌──────────────────────────────────────────────────┐
  │ Recent Proposals                    [View All ->] │
  │                                                   │
  │ Name          Client      Status     Updated      │
  │ ─────────────────────────────────────────────      │
  │ ASK Buddy     ClientCo    Published  2h ago       │
  │ AI Dashboard  AcmeCorp    Draft      Yesterday    │
  │ ...                                               │
  └──────────────────────────────────────────────────┘

  Table styling:
    Header:  bg-white/5 text-xs font-semibold text-white/50 uppercase
    Row:     border-b border-white/5 py-3 hover:bg-white/5 cursor-pointer
    Status:  Use badge/pill components defined above
    Actions: Three-dot menu (edit, publish, duplicate, delete)

Right column (lg:col-span-1):
  Activity Feed
  ┌───────────────────────────────┐
  │ Recent Activity               │
  │                               │
  │ ● Proposal "ASK" published    │
  │   2 hours ago                 │
  │                               │
  │ ● Client "AcmeCorp" viewed    │
  │   proposal "Dashboard"        │
  │   5 hours ago                 │
  │                               │
  │ ● Contract signed by          │
  │   "ClientCo"                  │
  │   Yesterday                   │
  └───────────────────────────────┘

  Activity item:
    flex gap-3 py-3 border-b border-white/5
    Dot:  w-2 h-2 rounded-full mt-1.5 flex-shrink-0
          Published: bg-teal, Viewed: bg-gold, Signed: bg-success
    Text: text-sm text-white/70
    Time: text-xs text-white/30
```

### 5.5 Proposals List (`/proposals`)

```
Layout: max-w-6xl mx-auto px-6 py-8

Header:
  flex items-center justify-between mb-6
  <h1 className="text-2xl font-bold text-white">Proposals</h1>
  <div className="flex gap-3">
    Search input (w-64, magnifying glass icon)
    Filter dropdown (status: all/draft/published)
    [+ New Proposal] primary button
  </div>

Table:
  Full-width table with columns:
  | Checkbox | Name | Client | Status | Views | Created | Actions |

  Bulk actions bar: appears when checkboxes selected
  bg-gold/10 border border-gold/20 rounded-lg px-4 py-2 mb-4
  "X selected" + [Delete] + [Export]

  Empty state:
    py-20 text-center
    <FileText size={48} className="text-white/10 mx-auto mb-4" />
    "No proposals yet"
    "Create your first proposal to get started."
    [+ New Proposal] primary button
```

### 5.6 Clients List (`/clients`)

Same table pattern as proposals. Columns: Name, Location, Proposals, Contracts, Last Activity, Actions.

Client detail page (`/clients/[id]`): Header with client name + stats, then tabs for Proposals, Contracts, Activity.

### 5.7 Editor Integration

The existing `ProposalEditor` and `ContractEditor` components remain largely unchanged. They are rendered inside the sidebar layout:

```
/new             -> Sidebar layout + ProposalEditor (hero state)
/edit/[id]       -> Sidebar layout + ProposalEditor (editor state)
/contracts/new   -> Sidebar layout + ContractEditor (hero state)
/contracts/[id]  -> Sidebar layout + ContractEditor (editor state)
```

The `ArrowLeft` back button in editor headers now navigates to `/proposals` or `/contracts` respectively (already implemented). The sidebar collapses or hides when in editor full-screen preview mode.

---

## 6. Settings Pages

### 6.1 Settings Layout

```
/settings routes use a sub-navigation pattern:

+------------------+----------------+----------------------------+
|    App Sidebar   | Settings Nav   | Settings Content           |
|    (w-64)        | (w-48)         | (flex-1, max-w-2xl)        |
+------------------+----------------+----------------------------+

Settings Nav:
  bg-transparent, border-r border-white/10, py-6 px-4
  Items:
    - Organization
    - Team
    - Billing
    - API Keys
    - Account

  Item styling: same as sidebar nav items but smaller (text-sm)
```

### 6.2 Organization Settings (`/settings/organization`)

```
Heading: "Organization" text-xl font-bold text-white mb-6

Sections (each in a card: bg-white/5 border border-white/10 rounded-xl p-6 mb-6):

1. General Info
   - Org name (text input)
   - Industry (select)
   - [Save Changes] primary button

2. Branding
   - Logo upload (drag zone, current logo preview, 120x120)
   - Primary color picker (hex input + color swatch preview)
   - Preview: small mock of how the proposal cover looks with current branding
   - [Save Branding] primary button

3. Custom Domain (Business+ plan)
   - Domain input (text, e.g. "proposals.yourdomain.com")
   - DNS instructions (expandable section)
   - Status badge (Pending / Verified / Error)
   - Plan gate: if on Free/Pro, show upgrade prompt instead
```

### 6.3 Team Management (`/settings/team`)

```
Heading: "Team" text-xl font-bold text-white mb-6

Invite Row:
  bg-white/5 border border-white/10 rounded-xl p-4 mb-6
  flex gap-3
  Email input (flex-1) + Role select (w-32, Admin/Member) + [Send Invite] primary sm

Members Table:
  bg-white/5 border border-white/10 rounded-xl overflow-hidden
  Columns: Avatar | Name | Email | Role | Status | Actions

  Role: Badge (Admin = gold, Member = default)
  Status: Active (teal), Invited (white/40)
  Actions: [...] menu -> Change role, Remove

  Current user row highlighted with subtle gold left border

Seat Count:
  text-xs text-white/40 mt-4
  "3 of 3 seats used" (with upgrade link if at limit)
```

### 6.4 Billing (`/settings/billing`)

```
Heading: "Billing" text-xl font-bold text-white mb-6

Current Plan Card:
  bg-gradient-to-r from-gold/10 to-teal/10 border border-gold/20 rounded-xl p-6 mb-6
  flex items-center justify-between
  Left:
    Plan name (text-lg font-bold text-gold) e.g. "Pro Plan"
    "$29/month" text-sm text-white/50
    "Renews Mar 9, 2026" text-xs text-white/30
  Right:
    [Change Plan] secondary button
    [Cancel Subscription] ghost danger text-xs

Usage Stats:
  bg-white/5 border border-white/10 rounded-xl p-6 mb-6
  Grid of usage meters:
  Each:
    Label: text-xs text-white/50 uppercase
    Bar:   h-2 rounded-full bg-white/10
           Inner: h-2 rounded-full bg-gold (width = usage %)
    Count: text-sm text-white "23 / 50 AI generations"

Payment Method:
  bg-white/5 border border-white/10 rounded-xl p-6 mb-6
  Card icon + "Visa ending in 4242"
  [Update Payment Method] link

Invoice History:
  bg-white/5 border border-white/10 rounded-xl overflow-hidden
  Table: Date | Amount | Status | Download
  Status badges: Paid (teal), Pending (gold), Failed (coral)
```

### 6.5 API Keys (`/settings/api`)

```
Heading: "API Keys" text-xl font-bold text-white mb-2
Subhead: "Use API keys to integrate ProposalKit with your tools."
         text-sm text-white/40 mb-6

Create:
  [+ Create API Key] primary sm button -> opens modal:
    Modal: Name input + permission checkboxes (read/write) + [Create]
    On create: shows key once in a monospace display with [Copy] button
    Warning: "This key will only be shown once. Store it securely."

Keys Table:
  bg-white/5 border border-white/10 rounded-xl overflow-hidden
  Columns: Name | Key (masked: pk_...last4) | Created | Last Used | Actions
  Actions: [Revoke] danger ghost button

Documentation Link:
  mt-6 text-sm text-gold hover:underline
  "View API documentation ->"
```

### 6.6 Account Settings (`/settings/account`)

```
Heading: "Account" text-xl font-bold text-white mb-6

Profile Section:
  bg-white/5 border border-white/10 rounded-xl p-6 mb-6
  Avatar upload (w-16 h-16 rounded-full) + [Change]
  Full name (text input)
  Email (text input, read-only with [Change Email] link)
  [Save Profile] primary button

Password Section:
  bg-white/5 border border-white/10 rounded-xl p-6 mb-6
  Current password (password input)
  New password (password input + strength meter)
  Confirm new password (password input)
  [Update Password] primary button

Two-Factor Authentication:
  bg-white/5 border border-white/10 rounded-xl p-6 mb-6
  Status: Disabled
  [Enable 2FA] secondary button -> QR code modal flow

Danger Zone:
  bg-coral/5 border border-coral/20 rounded-xl p-6
  "Delete Account"
  "This will permanently delete your account and all data."
  [Delete Account] danger button -> confirmation modal
```

---

## 7. Responsive and Mobile Strategy

### 7.1 Breakpoints

Use Tailwind defaults:

| Breakpoint | Width | Use |
|---|---|---|
| (default) | 0-639px | Mobile phone |
| `sm` | 640px+ | Large phone / small tablet |
| `md` | 768px+ | Tablet |
| `lg` | 1024px+ | Laptop |
| `xl` | 1280px+ | Desktop |

### 7.2 Mobile Sidebar Behavior

- **< lg (below 1024px)**: Sidebar is hidden by default. A hamburger icon in the top-left of the top bar toggles an overlay sidebar that slides in from the left.
- **>= lg**: Sidebar is always visible. Content area gets `ml-64`.

```
Overlay sidebar (mobile):
  fixed inset-0 z-40
  Backdrop: bg-black/60 (click to close)
  Sidebar:  w-64 bg-[var(--navy-light)] animate-slide-in-left

Toggle button in top bar:
  lg:hidden flex items-center
  <Menu size={20} className="text-white/60" />
```

### 7.3 Landing Page Mobile Adaptations

- Hero: `text-4xl` drops to `text-3xl` on mobile. Screenshot mockup goes full-width.
- Feature grid: `md:grid-cols-3` becomes single column on mobile.
- Pricing grid: `md:grid-cols-3` becomes single column; featured card stays visually prominent.
- Navigation: Hamburger menu replaces horizontal nav links.
- CTAs: Full-width buttons on mobile (`w-full`).

### 7.4 Dashboard Mobile Adaptations

- Overview cards: `lg:grid-cols-4` -> `sm:grid-cols-2` -> single column on smallest.
- Two-column (table + activity): stacks vertically. Activity feed moves below table.
- Tables: Horizontal scroll on mobile with sticky first column for name.

```
<div className="overflow-x-auto -mx-6 px-6">
  <table className="min-w-[600px] w-full">...</table>
</div>
```

### 7.5 Editor Mobile Adaptations

The editors already work reasonably well on mobile because:
- Hero state is centered and full-width
- Editor sidebar (section tabs) can stack above content on mobile
- Preview mode is full-width

For the ProposalEditor sidebar (section navigation):

```
On mobile (< lg):
  The section nav becomes a horizontal scrollable pill bar above the editor
  flex gap-1 overflow-x-auto pb-2 px-6 -mx-6
  Hides the left sidebar entirely

On desktop (>= lg):
  Keep existing sidebar layout (w-80 with section nav)
```

### 7.6 Touch Interactions

- All interactive targets minimum 44x44px touch area
- Drag-and-drop file upload falls back to tap-to-browse on mobile (already handled with `onClick` on drop zone)
- Swipe gestures: none required for v1 (avoid complexity)

---

## 8. Navigation Architecture

### 8.1 Route Map

```
Public (unauthenticated):
  /                    -> Landing page
  /pricing             -> Pricing page (can also be anchor on landing)
  /login               -> Login page
  /signup              -> Signup page
  /forgot-password     -> Password reset
  /p/[slug]            -> Public proposal view (existing)
  /c/[slug]            -> Public contract view (existing)

Authenticated (app):
  /dashboard           -> Dashboard home
  /proposals           -> Proposals list
  /new                 -> New proposal (editor hero state)
  /edit/[id]           -> Edit proposal
  /contracts           -> Contracts list
  /contracts/new       -> New contract (editor hero state)
  /contracts/[id]      -> Edit contract
  /clients             -> Clients list
  /clients/[id]        -> Client detail
  /templates           -> Templates list
  /reports             -> Reports / analytics
  /settings            -> Redirect to /settings/organization
  /settings/organization
  /settings/team
  /settings/billing
  /settings/api
  /settings/account
  /onboarding          -> Post-signup wizard (one-time)
```

### 8.2 Layout Components

```
PublicLayout:   Header (sticky nav) + content + Footer
                Used for: /, /pricing, /login, /signup

AppLayout:      Sidebar + TopBar + content
                Used for: /dashboard, /proposals, /contracts, /clients,
                          /templates, /reports, /settings/*

EditorLayout:   Sidebar (collapsible) + editor content
                Used for: /new, /edit/[id], /contracts/new, /contracts/[id]

MinimalLayout:  No sidebar/nav, just centered content
                Used for: /onboarding, /forgot-password
```

### 8.3 Auth Guard

- `proxy.ts` (Next.js 16 middleware replacement) checks auth on all `/dashboard`, `/proposals`, `/contracts`, `/clients`, `/templates`, `/reports`, `/settings`, `/new`, `/edit` routes.
- Unauthenticated users are redirected to `/login`.
- Authenticated users hitting `/` are redirected to `/dashboard`.
- Authenticated users hitting `/login` or `/signup` are redirected to `/dashboard`.

---

## 9. Migration Notes

### 9.1 What Changes

| Current | SaaS |
|---|---|
| `app/page.tsx` redirects to `/new` | Becomes landing page for unauth, redirect to `/dashboard` for auth |
| `PortalHeader` with tab nav | Replaced by `AppSidebar` component |
| `app/login/page.tsx` single password | Full email/password + OAuth login form |
| No signup | New `/signup` route with onboarding |
| No dashboard | New `/dashboard` route with overview cards + activity |
| No settings | Full settings suite under `/settings/*` |
| `config/brand.ts` hardcoded | Becomes default; overridden by org-level branding from DB |

### 9.2 What Stays the Same

- `ProposalEditor` and `ContractEditor` components stay intact (hero state, editor state, preview mode, AI generation tools)
- `ProposalRenderer` and `ContractRenderer` for public views
- `globals.css` color variables (extended, not replaced)
- `SafeHtml` component
- The overall dark aesthetic for the app interior
- File upload / drag-and-drop / AI generation patterns

### 9.3 New Components to Build

| Component | Description |
|---|---|
| `AppSidebar` | Persistent sidebar with org header, nav, user footer |
| `AppLayout` | Wraps sidebar + topbar + content area |
| `TopBar` | Breadcrumb + user menu + quick actions |
| `LandingPage` | Public marketing page (all sections above) |
| `SignupForm` | Email/password + OAuth + validation |
| `OnboardingWizard` | Multi-step post-signup flow |
| `SettingsLayout` | Sub-nav + content area for settings pages |
| `PricingTable` | Reusable pricing tier comparison |
| `UsageMeter` | Progress bar for plan usage tracking |
| `ActivityFeed` | Timeline of org events |
| `OverviewCard` | Stat card for dashboard metrics |
| `StatusBadge` | Reusable status pill (draft/published/signed) |
| `DataTable` | Sortable, filterable table with bulk actions |
| `EmptyState` | Placeholder for empty lists |
| `MobileSidebar` | Overlay sidebar for mobile viewport |

### 9.4 Implementation Priority

1. **AppLayout + AppSidebar + TopBar** -- Foundation for all authenticated pages
2. **Login/Signup pages** -- Gate to the app
3. **Dashboard** -- First thing users see
4. **Settings (Organization + Account)** -- Core tenant config
5. **Landing page** -- Marketing and conversion
6. **Onboarding wizard** -- Activation
7. **Settings (Team + Billing + API)** -- Growth features
8. **Mobile polish** -- Responsive refinement
