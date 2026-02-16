

# Boots Portal — Pricing & Packaging Strategy

**Version:** 1.0
**Last Updated:** February 8, 2026
**Product Owner:** Damara Carlentine

---

## 1. Unit Economics (Cost of Goods Sold)

All AI costs are based on **Claude Sonnet 4.5** (`claude-sonnet-4-5`) via Anthropic Messages API with native PDF document support.

| Action | API Cost | Method |
|---|---|---|
| Generate proposal (from PDF, 5 pages) | ~$0.12 | Native PDF base64 document block |
| Generate proposal (from pasted text) | ~$0.07 | Text input only |
| Convert proposal to contract | ~$0.05 | Structured JSON transform |
| Generate report section | ~$0.08 | Per section |
| Parse README / meeting notes | ~$0.07 | Text input to Claude |
| Template load/save | $0.00 | No AI call, database only |

### Cost Optimization Levers

| Technique | Savings | When to Use |
|---|---|---|
| **Prompt Caching** | System prompt reads at 10% of base cost ($0.30/MTok vs $3/MTok) | Always-on for system prompts — auto-refreshes on 5-min TTL |
| **Batch API** | 50% off all tokens ($1.50/MTok input, $7.50/MTok output) | Bulk import of legacy documents, batch report generation |
| **Batch + Caching** | Stacks — up to 60-70% savings | High-volume async processing |

### Token Cost Reference (Sonnet 4.5)

| Rate Type | Input | Output |
|---|---|---|
| Standard | $3.00/MTok | $15.00/MTok |
| Prompt Cache Write (5m) | $3.75/MTok | — |
| Prompt Cache Read | $0.30/MTok | — |
| Batch API | $1.50/MTok | $7.50/MTok |

### PDF Token Consumption

Each PDF page sent via native document support consumes:
- **Text tokens:** ~1,500-3,000 per page (depends on content density)
- **Image tokens:** Each page rendered as image for visual understanding (charts, tables, layouts)
- **Combined:** ~3,000-5,000 tokens per page

**Limits:** 100 pages max per request, 32MB max request size.

---

## 2. Pricing Tiers

### SOLO — $29/month
*"For freelancers who hate writing proposals"*

| Feature | Included |
|---|---|
| AI-generated proposals | 10/month |
| Contracts (from proposals) | 10/month |
| File uploads (PDF, DOCX, TXT) | Included |
| Clients | 25 |
| Saved templates | 3 |
| Branding | Boots Portal default |
| Support | Email |

**COGS:** 10 proposals x $0.12 = **$1.20**
**Gross Profit:** $27.80 (96% margin)

**Target Customer:** Solo consultants, freelance developers, designers, photographers, independent contractors — people who send 2-3 proposals a week and currently spend 2+ hours writing each one manually.

---

### GROWTH — $79/month
*"For growing teams closing more deals"*

| Feature | Included |
|---|---|
| AI-generated proposals | 50/month |
| Contracts | 50/month |
| AI Report Builder | 10 reports/month |
| File uploads (PDF, DOCX, TXT) | Included |
| Clients | Unlimited |
| Saved templates | Unlimited |
| Real-time document tracking | Opens, views, time spent |
| Branding | Custom logo + colors |
| Support | Priority email + chat |

**COGS:** 50 proposals x $0.12 + 10 reports x $0.40 = **$10.00**
**Gross Profit:** $69.00 (87% margin)

**Target Customer:** Small agencies, law firms, consulting shops, general contractors, marketing agencies — teams doing 10+ proposals a week who need to look professional and move fast.

---

### AGENCY — $199/month
*"Your brand, your platform, your clients"*

| Feature | Included |
|---|---|
| AI-generated proposals | Unlimited* |
| Contracts | Unlimited* |
| AI Report Builder | Unlimited* |
| File uploads | Included |
| Clients | Unlimited |
| Saved templates | Unlimited |
| Real-time document tracking | Full analytics dashboard |
| E-signatures | Included (when available) |
| Branding | **Full white-label** — custom domain, logo, colors, footer, emails |
| Configuration | Per-tenant `brand.ts` override |
| Support | Dedicated onboarding + Slack channel |

*\*Fair use policy: ~200 AI generations/month included. Overage billed at $0.50/generation.*

**COGS at 200 generations:** 200 x $0.12 = **$24.00**
**Gross Profit:** $175.00 (88% margin)

**Target Customer:** Agencies that want to offer proposal/contract generation to their clients under their own brand. They're reselling Boots Portal's AI infrastructure as their own product. The `brand.ts` white-label architecture makes this possible with zero custom code per tenant.

---

## 3. Competitive Positioning

### Market Comparison

| Competitor | Starting Price | AI Generation | Key Limitation |
|---|---|---|---|
| PandaDoc | $35/user/month | No | Templates only, manual fill |
| Proposify | $49/user/month | No | Design-focused, no AI |
| Qwilr | $35/user/month | No | Web-based, no AI |
| Better Proposals | $19/user/month | No | Templates only |
| HoneyBook | $16/month | No | CRM + basic templates |
| **Boots Portal** | **$29/month** | **Yes — 60-second AI generation** | **The only tool that generates from raw input** |

### Differentiation Statement

Every competitor in the proposal software space gives users templates and makes them fill in the blanks. Boots Portal is the only platform that takes raw, unstructured input — a PDF of meeting notes, a pasted call transcript, an uploaded RFP document — and generates a complete, client-ready proposal in 60 seconds using AI.

**Core differentiator:** Upload your document, get your proposal. One step. No forms. No templates to learn. No formatting to fix. The AI reads the document (including charts, tables, and handwritten notes via Claude's native PDF vision), extracts the key information, and produces a polished, structured proposal with executive summary, scope, timeline, pricing, and next steps.

One click converts it to a contract. (Future: one click sends for e-signature and payment.)

---

## 4. Revenue Projections

### Conservative Scenario (First 12 Months)

| Month | Solo ($29) | Growth ($79) | Agency ($199) | MRR | API COGS | Net |
|---|---|---|---|---|---|---|
| 3 | 20 | 5 | 1 | $1,174 | ~$100 | $1,074 |
| 6 | 50 | 15 | 3 | $3,232 | ~$300 | $2,932 |
| 12 | 100 | 30 | 8 | $6,862 | ~$700 | $6,162 |

### Key Assumptions
- Solo users average 5 proposals/month (half their limit)
- Growth users average 25 proposals/month + 5 reports
- Agency users average 100 generations/month (half their fair use)
- Churn: ~5% monthly for Solo, ~3% for Growth, ~2% for Agency

---

## 5. Add-On Revenue (Future Enhancements)

| Add-On | Price | Margin | Tied to PRD Enhancement |
|---|---|---|---|
| E-signatures | +$10/month per tier | ~95% | Enhancement #1 |
| Payment processing | 1-2% transaction fee | Pass-through + margin | Enhancement #5 |
| Bulk document import | $0.25/document | ~75% (Batch API) | Enhancement #4 |
| Overage generations | $0.50/generation | ~75% | All tiers |
| Priority AI (Opus model) | +$20/month | ~60% | Premium speed tier |
| Quoting module | +$15/month | ~90% | Enhancement #2 |
| Analytics & notifications | Included in Growth+ | — | Enhancement #9 |

---

## 6. Technical Architecture for Tiered Pricing

### Implementation Notes

- **Usage tracking:** Each AI generation call should log: `user_id`, `tier`, `action_type`, `tokens_used`, `cost`, `timestamp` to a `usage_logs` table
- **Rate limiting:** Enforce monthly generation limits per tier at the API route level
- **White-label:** Agency tier uses per-tenant `brand.ts` overrides stored in a `tenants` table, loaded at request time via the auth context
- **Metering:** Track `cache_creation_input_tokens`, `cache_read_input_tokens`, and `input_tokens` from Claude API responses for accurate COGS reporting
- **Prompt caching:** System prompt cached with `cache_control: {"type": "ephemeral"}` on every AI call — 90% savings on repeated system prompt tokens

### Model Strategy

| Use Case | Model | Rationale |
|---|---|---|
| Proposal generation | Sonnet 4.5 | Best speed/quality balance for structured output |
| Report generation | Sonnet 4.5 | Same — complex but structured |
| Contract conversion | Sonnet 4.5 | Deterministic transform |
| Future "Priority" tier | Opus 4.6 | Premium upsell, highest quality |
| Bulk import (Batch API) | Sonnet 4.5 | 50% cost savings, async acceptable |

---

## 7. Go-To-Market Positioning

### Tagline Options
- "Your meeting notes become proposals in 60 seconds"
- "Upload. Generate. Close."
- "The AI proposal platform that does the work for you"

### Key Selling Points (by tier)

**Solo:** "Stop spending Sunday nights writing proposals. Upload your meeting notes and let AI do it in 60 seconds. $29/month."

**Growth:** "Your team closes more deals when proposals go out in minutes, not days. Unlimited clients, custom branding, document tracking. $79/month."

**Agency:** "Offer AI-powered proposals under your brand. Full white-label. Your domain. Your logo. Your clients never know. $199/month."
