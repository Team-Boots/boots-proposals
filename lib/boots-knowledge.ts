/**
 * Compiled product knowledge for Boots AI assistant.
 * Injected into the system prompt — no RAG, no vector DB.
 */
export function getBootsKnowledge(): string {
  return `
## Product: Boots Proposal System
AI-powered SaaS that generates professional proposals, contracts, and reports in under 60 seconds.
Website: agentboots.ai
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

## Enterprise Infrastructure
Built for serious businesses, not a startup side project.

### Data Isolation (Multi-Tenant RLS)
Every organization's data is isolated at the database level using PostgreSQL Row-Level Security. No customer can ever see, query, or accidentally access another customer's data. This is the same isolation pattern used by enterprise SaaS platforms.

### AI Kill Switch (3 Levels)
- Global: System-wide emergency stop for all AI processing
- Organization: Per-org toggle to disable AI features instantly
- Job: Cancel any individual AI job mid-execution
This gives administrators full control over AI behavior at every level.

### Audit Logging
Full audit trail of all actions — who did what, when, and to which resource. Every proposal generation, edit, publish, and team change is logged.

### Role-Based Access Control
Four roles with granular permissions:
- Owner: Full control, billing, team management
- Admin: Manage team, all documents, settings
- Member: Create and edit own documents
- Viewer: Read-only access to shared documents

### AI Brain (Per-Org Learning)
A dedicated AI Brain service that learns each organization's style, terminology, and preferences over time. The more you use Boots, the better it gets at writing in YOUR voice.

## Founder
Damara Carlentine — 25 years of enterprise AI experience. Built McHire, the conversational AI platform that handles hiring for 14,000 McDonald's restaurants worldwide. Previously built enterprise AI at Paradox. Now bringing that same enterprise-grade AI infrastructure to small businesses with Boots.

## Why Boots Is Different
- Multi-Agent Pipeline: Not a ChatGPT wrapper. Boots uses a structured multi-agent system — extraction, generation, and refinement are separate specialized steps.
- AI Brain: Per-organization learning that improves with every document you create.
- Enterprise Governance at SMB Price: Kill switches, audit logging, RLS isolation, RBAC — the infrastructure Fortune 500 companies demand, available at $29/month.
- Built by someone who's done it before: The founder built AI that processes millions of conversations for the world's largest restaurant chain. Boots applies that same discipline to small business proposals.
`.trim();
}
