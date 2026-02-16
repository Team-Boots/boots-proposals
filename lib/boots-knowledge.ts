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
