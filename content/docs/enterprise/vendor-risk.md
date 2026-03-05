---
title: "Vendor Risk Review"
description: "Infrastructure vendor survivability, compliance posture, and replacement risk analysis"
section: "enterprise"
order: 2
---

# Vendor Risk Review

This document evaluates the survivability, compliance posture, and replacement risk of every infrastructure vendor in the Boots AI stack — for security reviewers, CTOs, and procurement teams.

## Executive summary

Your stack—as evidenced by the migrations and worker utilities visible in the screenshots—already contains several "enterprise-shaped" primitives that most early agent apps lack: row-level security policy work, explicit multi-tenancy schema evolution, job orchestration, and an explicit kill-switch concept. That puts you materially ahead of the average "LLM wrapper" product that gets commoditized by free assistants and contractor-built clones.

The core misunderstanding in "Supabase / Vercel / Sentry / Fly / Anthropic aren't going to make it" is category error. Those are **infrastructure and control-surface vendors**, not thin AI apps. The "once-hot → replaced by free LLMs/freelancers" pattern hits **UI wrappers and prompt-template SaaS**, not platforms that sell compliance artifacts, auditing posture, tenancy controls, and deep developer distribution. Supabase is explicitly positioning around secure backend primitives and compliance (SOC 2 Type 2, encryption, vulnerability management). Vercel publishes a broad compliance suite (SOC 2 Type 2, ISO 27001:2022, PCI) and a trust center intended for enterprise security reviews. Fly positions itself as SOC 2 Type 2 and security-forward, with concrete infrastructure isolation and private networking claims. Sentry publishes SOC 2 Type II / ISO 27001 and explicit multi-tenant hosting notes relevant to vendor risk questionnaires. Anthropic is not showing "fragility" signals—on the contrary, it publicly announced an enormous 2026 funding event and describes large enterprise penetration (self-reported), plus lists updated compliance artifacts in its trust portal.

Where you are still likely to get blocked in real enterprise procurement is **not** "you forgot RLS." It's the harder stuff: provable tenant isolation boundaries (especially around service roles), audit-grade logging of model/tool actions, prompt-injection defenses, safe tool execution, and deployability in constrained network environments. Those map directly to modern LLM risk taxonomies like the OWASP LLM Top 10 (prompt injection, insecure output handling, model DoS) and governance frameworks like the NIST AI RMF / GenAI profile.

## What the screenshots show about your current architecture

From the repository snapshots:

* You have a **Next.js-style app repo** (presence of `next.config.ts`, project root structure, and `vercel.json`), plus multiple Sentry configs (`sentry.server.config.ts`, `sentry.edge.config.ts`, `sentry.client.config.ts`) indicating both client and server/edge instrumentation.
* You have a `supabase/migrations/` directory with explicit SQL migration naming that strongly suggests:
  * explicit **multi-tenancy table evolution** (e.g., `002_create_multi_tenancy_tables.sql`, `003_add_org_id_to_existing_tables.sql`)
  * explicit **RLS policy work** (`004_rls_policies.sql`, plus later fixes like `020_fix_agent_runs_rls_onboarding.sql`)
  * explicit **security hardening** (`021_security_hardening.sql`)
  * explicit **job and kill-switch controls** (`007_jobs_and_kill_switches.sql`) and job type expansion (`009_add_extract_text_job_type.sql`, `010_add_generate_contract_job_type.sql`).
* You have a separate `worker/` artifact with strong production intent:
  * `fly.toml`, `Dockerfile` suggest a deployment target consistent with Fly
  * `utils/kill-switch.ts`, `utils/jobs.ts`, `utils/logger.ts`, `utils/sentry.ts` suggests operational plumbing for background processing, observability, and safety controls.

A reasonable reconstruction of the macro-architecture:

```mermaid
flowchart LR
  A[Web App\nNext.js UI + API routes] -->|auth/session| B[Postgres + RLS\nSupabase]
  A -->|enqueue jobs| C[Jobs table / queue\nSupabase]
  C --> D[Worker\nFly deployment]
  D -->|reads tenant-scoped data| B
  D -->|LLM calls| E[Model Provider\n(e.g., Anthropic)]
  A -->|monitoring| F[Sentry]
  D -->|monitoring| F

  subgraph Safety Controls
    G[Kill Switch\n(DB + worker gate)]
    H[RLS Policies\norg_id scoping]
    I[Security Hardening\nmigrations + config]
  end

  G -.-> D
  G -.-> A
  H -.-> B
  I -.-> A
  I -.-> D
```

This is a solid baseline: you separated synchronous UX from asynchronous "agent work," and you're trying to enforce tenancy at the data layer with RLS rather than purely in application code.

## Reality check on vendor survivability and replacement risk

You asked—implicitly—whether these vendors face the same decline pattern as "hot AI tools" displaced by freelancers/free LLMs. They generally do not, because their products are **foundational infrastructure with compliance posture** rather than "LLM UI value."

### Supabase

Supabase is explicitly described as an "open-source database startup" in reporting and is scaling on the back of AI app growth; Reuters reports a $5B valuation and multi-million developer reach. That is not a "decline" signature; it's the opposite.

On the enterprise security axis, Supabase's own documentation asserts SOC 2 Type 2 compliance (annual assessment) and provides a clear shared-responsibility boundary statement—exactly what security reviewers ask for. Its public security page explicitly claims encryption at rest (AES-256) and TLS in transit, plus regular penetration tests, vulnerability scanning, and rate limiting/spend caps.

Replacement risk profile:
* **Low strategic replacement risk**: if you need Postgres + RLS + auth + storage, there are alternatives, but Supabase is competing on integrated developer experience and "secure-by-default" posture.
* **Low existential risk to you** if you architect for portability: because the core primitive is Postgres, you can migrate (painful, but feasible).

### Vercel

Vercel is not in the "wrapper collapse" class; it's a distribution and deployment platform sitting directly in the workflow of frontend teams, and it is publishing the enterprise compliance signals you'd expect from a vendor trying to win regulated workloads.

Their docs explicitly state SOC 2 Type 2 attestation (Security, Confidentiality, Availability) and ISO 27001:2022 certification, plus a broader set of compliance support claims including GDPR and PCI materials. Their trust center is structured to support "start your security review" workflows.

Replacement risk profile:
* **Medium replacement risk** for you: Vercel's value is convenience and integration; self-hosting or moving to other platforms is doable but can be operationally expensive. The mitigation is to keep your runtime assumptions portable (avoid platform-specific lock-in where possible).
* **Low likelihood of "not making it"** based on current posture: compliance publishing and trust center maturity are "enterprise-survival behaviors," not retreat signals.

### Sentry

Sentry is mature observability infrastructure, which tends to be sticky and less susceptible to "free LLM displacement." Sentry's security and trust documentation explicitly lists SOC 2 Type I/II, ISO 27001, and HIPAA attestation, and it describes multi-tenant hosting and regional hosting options (US and Germany).

Replacement risk profile:
* **Low replacement risk** if you use it correctly (scrub PII, avoid shipping secrets). Their trust center explicitly calls out customer control over personal data via SDK configuration and scrubbing tools.
* Enterprises will ask "what leaves our boundary?"—you'll need a crisp answer for what telemetry data gets sent and how it's scrubbed. Sentry gives you the artifacts; you still own your configuration and data governance.

### Fly.io

Fly is positioning hard on security posture: it explicitly claims SOC 2 Type 2, BAAs, and use of private networking, plus a strong "security engineering is large" narrative and named pentest firms. Their docs provide unusually detailed statements about internal access controls, audit trails, encryption, and workload isolation using Firecracker virtualization.

Replacement risk profile:
* **Medium replacement risk** for you: moving a containerized worker to another platform is generally feasible, but you may lose Fly-specific private networking convenience.
* **Procurement risk varies**: some enterprises are comfortable; others will force you into their cloud account/VPC. Your mitigation is to keep your worker deployable via Docker/Kubernetes without rewriting everything.

### Anthropic

Anthropic is categorically not showing a "declining hot tool" signature in the publicly available signals. It published a Feb 2026 announcement of a massive Series G raise and describes extensive enterprise usage metrics (self-reported), plus broad cloud availability claims. Separately, its trust portal search snippet states refreshed SOC 2 Type II and ISO 27001 artifacts and HIPAA attestation availability.

Replacement risk profile:
* **Model-provider switching is structurally possible**, but the enterprise trend is multi-model and brokered access (routing, policy enforcement). Your mitigation is to build a provider-agnostic interface and keep prompts/tools/versioning under your control.
* The practical "risk" is not Anthropic failing; it's **governance and data control** around model use and tool execution—which you must own regardless of provider.

## OWASP LLM Top 10 Alignment

The modern baseline risk model is well captured by OWASP's LLM Top 10 categories (prompt injection, insecure output handling, model DoS, sensitive info disclosure). Governance programs increasingly reference AI RMF / GenAI profiles for lifecycle oversight rather than ad-hoc controls.

### What you already have that matters

**Tenant isolation at the data layer (RLS + org-scoped schema evolution).** Enterprise-grade direction because it shifts enforcement into the database, not "best effort in app code."

**Operational separation between UX and agent work (worker + job types).** Enterprises prefer clear separation of concerns because it simplifies auditing, throttling, and incident response.

**Kill switch concept (DB + worker gating).** Enterprises love kill switches because incident response is real.

**Hardening as migrations, not "tribal knowledge."** Explicit "security hardening" migrations means you are treating security posture as code.

### Practical readiness rating

* **Architecture maturity:** strong early-stage production instincts (worker separation, migrations, observability hooks).
* **Tenancy maturity:** above average (RLS-first approach), enterprise-grade once "no bypass paths" is demonstrated.
* **Safety maturity:** promising due to kill switch, incomplete until explicit prompt-injection defenses, tool gating, and eval/test harnesses are aligned to OWASP risk categories.
* **Procurement readiness:** medium. Underlying vendors publish the right artifacts (SOC 2/ISO, trust centers). The missing piece is your own evidence pack and deployment options.

## Sources

- [Reuters: Supabase $5B Valuation](https://www.reuters.com/business/database-startup-supabase-notches-5-billion-valuation-funding-round-2025-10-03/)
- [Supabase SOC 2 Compliance](https://supabase.com/docs/guides/security/soc-2-compliance)
- [Supabase Security](https://supabase.com/security)
- [Vercel Compliance](https://vercel.com/docs/security/compliance)
- [Vercel Trust Center](https://security.vercel.com/)
- [Sentry Security](https://sentry.io/security/)
- [Sentry Trust Center](https://sentry.io/trust/)
- [Fly.io Security](https://fly.io/security/)
- [Fly.io Healthcare / BAA](https://fly.io/docs/about/healthcare/)
- [Anthropic Series G Announcement](https://www.anthropic.com/news/anthropic-raises-30-billion-series-g-funding-380-billion-post-money-valuation)
- [Anthropic Trust Portal](https://trust.anthropic.com/)
- [OWASP LLM Top 10](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
- [NIST AI Risk Management Framework](https://nvlpubs.nist.gov/nistpubs/ai/nist.ai.100-1.pdf)
