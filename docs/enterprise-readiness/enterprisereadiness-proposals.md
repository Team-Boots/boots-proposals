# Enterprise Readiness and Vendor Risk Review for Your Agent Proposal Generator Stack

## Executive summary

Your stack—as evidenced by the migrations and worker utilities visible in the screenshots—already contains several “enterprise-shaped” primitives that most early agent apps lack: row-level security policy work, explicit multi-tenancy schema evolution, job orchestration, and an explicit kill-switch concept. That puts you materially ahead of the average “LLM wrapper” product that gets commoditized by free assistants and contractor-built clones.

The core misunderstanding in “Supabase / Vercel / Sentry / Fly / Anthropic aren’t going to make it” is category error. Those are **infrastructure and control-surface vendors**, not thin AI apps. The “once-hot → replaced by free LLMs/freelancers” pattern hits **UI wrappers and prompt-template SaaS**, not platforms that sell compliance artifacts, auditing posture, tenancy controls, and deep developer distribution. Supabase is explicitly positioning around secure backend primitives and compliance (SOC 2 Type 2, encryption, vulnerability management). citeturn3view0turn3view1turn8view0 Vercel publishes a broad compliance suite (SOC 2 Type 2, ISO 27001:2022, PCI) and a trust center intended for enterprise security reviews. citeturn4view0turn4view2 Fly positions itself as SOC 2 Type 2 and security-forward, with concrete infrastructure isolation and private networking claims. citeturn6view0turn6view2 Sentry publishes SOC 2 Type II / ISO 27001 and explicit multi-tenant hosting notes relevant to vendor risk questionnaires. citeturn5view0turn5view2 Anthropic is not showing “fragility” signals—on the contrary, it publicly announced an enormous 2026 funding event and describes large enterprise penetration (self-reported), plus lists updated compliance artifacts in its trust portal. citeturn7view1turn1search0

Where you are still likely to get blocked in real enterprise procurement is **not** “you forgot RLS.” It’s the harder stuff: provable tenant isolation boundaries (especially around service roles), audit-grade logging of model/tool actions, prompt-injection defenses, safe tool execution, and deployability in constrained network environments. Those map directly to modern LLM risk taxonomies like the OWASP LLM Top 10 (prompt injection, insecure output handling, model DoS) and governance frameworks like the entity["organization","NIST","us standards agency"] AI RMF / GenAI profile. citeturn9search1turn9search0turn9search7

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

A reasonable reconstruction of the macro-architecture looks like this:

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

This is a solid baseline: you separated synchronous UX from asynchronous “agent work,” and you’re trying to enforce tenancy at the data layer with RLS rather than purely in application code.

## Reality check on vendor survivability and replacement risk

You asked—implicitly—whether these vendors face the same decline pattern as “hot AI tools” displaced by freelancers/free LLMs. They generally do not, because their products are **foundational infrastructure with compliance posture** rather than “LLM UI value.”

### Supabase

Supabase is explicitly described as an “open-source database startup” in reporting and is scaling on the back of AI app growth; Reuters reports a $5B valuation and multi-million developer reach. citeturn8view0 That is not a “decline” signature; it’s the opposite.

On the enterprise security axis, Supabase’s own documentation asserts SOC 2 Type 2 compliance (annual assessment) and provides a clear shared-responsibility boundary statement—exactly what security reviewers ask for. citeturn3view0 Its public security page explicitly claims encryption at rest (AES‑256) and TLS in transit, plus regular penetration tests, vulnerability scanning, and rate limiting/spend caps. citeturn3view1

Replacement risk profile:
* **Low strategic replacement risk**: if you need Postgres + RLS + auth + storage, there are alternatives, but Supabase is competing on integrated developer experience and “secure-by-default” posture. citeturn3view1turn8view1  
* **Low existential risk to you** if you architect for portability: because the core primitive is Postgres, you can migrate (painful, but feasible). Reuters explicitly frames it as Postgres-based. citeturn8view0

### Vercel (assuming “verbal” = Vercel, based on `vercel.json`)

Vercel is not in the “wrapper collapse” class; it’s a distribution and deployment platform sitting directly in the workflow of frontend teams, and it is publishing the enterprise compliance signals you’d expect from a vendor trying to win regulated workloads.

Their docs explicitly state SOC 2 Type 2 attestation (Security, Confidentiality, Availability) and ISO 27001:2022 certification, plus a broader set of compliance support claims including GDPR and PCI materials. citeturn4view0turn4view1 Their trust center is structured to support “start your security review” workflows. citeturn4view2

Replacement risk profile:
* **Medium replacement risk** for you: Vercel’s value is convenience and integration; self-hosting or moving to other platforms is doable but can be operationally expensive. The mitigation is to keep your runtime assumptions portable (avoid platform-specific lock-in where possible).
* **Low likelihood of “not making it”** based on current posture: compliance publishing and trust center maturity are “enterprise-survival behaviors,” not retreat signals. citeturn4view2turn4view0

### Sentry

Sentry is mature observability infrastructure, which tends to be sticky and less susceptible to “free LLM displacement.” Sentry’s security and trust documentation explicitly lists SOC 2 Type I/II, ISO 27001, and HIPAA attestation, and it describes multi-tenant hosting and regional hosting options (US and Germany). citeturn5view0turn5view2

Replacement risk profile:
* **Low replacement risk** if you use it correctly (scrub PII, avoid shipping secrets). Their trust center explicitly calls out customer control over personal data via SDK configuration and scrubbing tools. citeturn5view2  
* Enterprises will ask “what leaves our boundary?”—you’ll need a crisp answer for what telemetry data gets sent and how it’s scrubbed. Sentry gives you the artifacts; you still own your configuration and data governance. citeturn5view2turn5view0

### Fly (assuming “ifly” = Fly, based on `fly.toml`)

Fly is positioning hard on security posture: it explicitly claims SOC 2 Type 2, BAAs, and use of private networking, plus a strong “security engineering is large” narrative and named pentest firms. citeturn6view0 Their docs provide unusually detailed statements about internal access controls, audit trails, encryption, and workload isolation using Firecracker virtualization. citeturn6view1turn6view2

Replacement risk profile:
* **Medium replacement risk** for you: moving a containerized worker to another platform is generally feasible, but you may lose Fly-specific private networking convenience.  
* **Procurement risk varies**: some enterprises are comfortable; others will force you into their cloud account/VPC. Your mitigation is to keep your worker deployable via Docker/Kubernetes without rewriting everything.

### Anthropic

Anthropic is categorically not showing a “declining hot tool” signature in the publicly available signals. It published a Feb 2026 announcement of a massive Series G raise and describes extensive enterprise usage metrics (self-reported), plus broad cloud availability claims. citeturn7view1 Separately, its trust portal search snippet states refreshed SOC 2 Type II and ISO 27001 artifacts and HIPAA attestation availability. citeturn1search0

Replacement risk profile:
* **Model-provider switching is structurally possible**, but the enterprise trend is multi-model and brokered access (routing, policy enforcement). Your mitigation is to build a provider-agnostic interface and keep prompts/tools/versioning under your control.
* The practical “risk” is not Anthropic failing; it’s **governance and data control** around model use and tool execution—which you must own regardless of provider. This is exactly why OWASP LLM Top 10 and AI RMF exist. citeturn9search1turn9search0

## Where your project stands against enterprise controls

To evaluate your system “based on the research,” the right lens is: do you cover the failure modes that enterprises *actually* care about in agent systems?

The modern baseline risk model is well captured by OWASP’s LLM Top 10 categories (prompt injection, insecure output handling, model DoS, sensitive info disclosure). citeturn9search1turn9search8 And governance programs increasingly reference AI RMF / GenAI profiles for lifecycle oversight (govern/map/measure/manage) rather than ad-hoc “we have a prompt.” citeturn9search0turn9search7

### What you already have that matters

**Tenant isolation at the data layer (RLS + org-scoped schema evolution).** That’s an enterprise-grade direction because it shifts enforcement into the database, not “best effort in app code.” Your migrations indicate deliberate RLS policy work and iterative fixes. This aligns with Supabase’s own emphasis on security boundaries and shared responsibility—RLS is one of the primary controls you’re expected to implement correctly when using Postgres as a multi-tenant store. citeturn3view0turn3view1

**Operational separation between UX and agent work (worker + job types).** Enterprises prefer clear separation of concerns because it simplifies auditing, throttling, and incident response. It also makes cost controls easier (model calls can be centralized in the worker).

**Kill switch concept (DB + worker gating).** Enterprises love kill switches because incident response is real. Under AI RMF-style “Manage” thinking, this is a practical control for halting unsafe behavior or runaway costs. citeturn9search0turn9search18

**Hardening as migrations, not “tribal knowledge.”** Having explicit “security hardening” migrations suggests you are treating security posture as code, which is how serious teams operate.

### The hard gaps that typically block enterprise adoption

**RLS is not enough unless you prove “no bypass.”** The common failure mode is accidental use of a privileged service role (or a buggy RPC) that bypasses RLS and leaks cross-tenant data. Supabase explicitly explains the compliance boundary and shared responsibility: you must ensure your usage of the platform does not compromise its controls. citeturn3view0turn3view1  
What enterprises will ask you to demonstrate:
* “Show me that every query path is tenant-scoped” (including background jobs, admin tooling, analytics, exports).
* “Show me how privileged keys are protected and rotated.”
* “Show me how you prevent cross-tenant caching issues” (edge caching, memoization keyed only by URL, etc.).

**Prompt injection and cross-prompt injection defenses.** If your agent ingests uploaded docs, scraped pages, or customer-provided text, you are exposed to indirect prompt injection (“document attacks”) as described in vendor security literature. Microsoft’s Prompt Shields documentation explicitly distinguishes user prompt attacks and document attacks, where third-party content can embed adversarial instructions. citeturn9search2turn9search14  
In OWASP terms, this lands in prompt injection and insecure output handling—especially if LLM outputs are passed into downstream tools without strict validation. citeturn9search1turn9search8

**Tool safety / output gating (“insecure output handling”).** If your proposal generator can trigger side effects (send emails, create invoices, write to CRM, generate contracts to be executed), you must treat LLM outputs as untrusted input. OWASP explicitly frames insecure output handling as insufficient validation/sanitization of LLM outputs before passing them to other systems. citeturn9search8

**Model DoS / runaway cost controls.** Background workers plus agent loops can burn money fast. OWASP calls out model denial of service as a risk where resource-heavy operations can cause disruption and cost increases. citeturn9search1 Enterprises will expect tenant quotas, rate limits, bounded tool calls, and “stop conditions” that are enforceable at runtime.

**Audit-grade logging and evidentiary artifacts.** Sentry is great for errors and traces, but enterprises also want **audit logs of AI actions**: prompts (or hashes), tool calls, retrieved documents, policy decisions, and kill-switch actions—stored in a tamper-evident way with retention controls. AI RMF and the GenAI profile emphasize lifecycle risk management and evidence generation rather than one-time reviews. citeturn9search0turn9search7

**Deployment model flexibility.** Many enterprises (especially regulated) will demand “in our cloud” (private networking, customer-managed keys, constrained egress). Your current design is already closer to portable (Docker worker, SQL migrations). But Vercel/Fly/Supabase as SaaS can trigger vendor onboarding friction even when they have SOC 2 and ISO artifacts—because “where does data flow” and “who can access it” still must be proven per deployment. Supabase and Vercel both explicitly use shared responsibility language. citeturn3view0turn4view0

### A practical readiness rating for your current state

Given what is visible, I’d place you here:

* **Architecture maturity:** strong early-stage production instincts (worker separation, migrations, observability hooks).  
* **Tenancy maturity:** above average (RLS-first approach), but enterprise-grade only once you can demonstrate “no bypass paths” and tenant-aware caching/policy enforcement end-to-end.  
* **Safety maturity:** promising due to kill switch, but incomplete until you have explicit prompt-injection defenses, tool gating, and eval/test harnesses aligned to OWASP risk categories. citeturn9search1turn9search8turn9search2  
* **Procurement readiness:** medium. Your underlying vendors publish the right artifacts (SOC 2/ISO, trust centers). citeturn3view1turn4view0turn5view2turn6view0turn1search0 The missing piece is your own evidence pack and deployment options.

## What I would change next to make this “enterprise-ready by default”

This is the minimum set of work that tends to convert “good engineering” into “enterprise adoptable without a six‑month security stall.”

### Make your safety controls explicitly map to recognized risk taxonomies

Build a simple internal “control map” that ties your mitigations to OWASP LLM Top 10 categories (at least: prompt injection, insecure output handling, model DoS, sensitive data exposure). citeturn9search1turn9search8 This turns your security story from “we hardened stuff” into “we can show auditors a known framework mapping.”

For prompt injection, do not rely on prompt wording. Add explicit detection and isolation around external content and retrieval pipelines. Microsoft’s Prompt Shields materials are useful as design reference for separating user prompt vs document attack surfaces. citeturn9search2turn9search14

### Promote kill switch from “feature” to “policy engine”

Your repo hints at kill switches both in schema and code. The next step is making it enterprise-useful:

* Support **tenant-level**, **user-level**, and **system-wide** kill switches.
* Make kill switches enforceable at multiple layers: UI actions, API gateway, worker runtime, and model/tool call wrapper.
* Log every kill-switch decision as an audit event (who, what, why, correlation id), because incident response requires forensic reconstruction. AI RMF emphasizes govern/manage as organizational functions with oversight, not just code paths. citeturn9search0turn9search18

### Harden multi-tenancy beyond RLS

RLS is a powerful primitive, but the enterprise question is “can you prove isolation under failure?” Practical improvements:

* Strict separation of “user-context queries” vs “service/admin queries,” with formal review and automated tests that attempt cross-tenant access.
* Tenant-scoped cache keys everywhere (edge caches, server caches, background job memoization).
* Strong secrets hygiene: privileged Supabase keys and model keys stored in a secrets manager, rotated, least-privilege wherever possible.
* Document the shared-responsibility model for your own product the way Supabase and Vercel do for theirs—enterprises *expect* this artifact. citeturn3view0turn4view0

### Treat observability as dual-track: “debug” and “audit”

Sentry gives you a strong baseline for debugging and uptime posture and publishes compliance artifacts (SOC 2 Type II / ISO 27001 / HIPAA attestation). citeturn5view0turn5view2 But it is not an audit log system.

Implement a second track of logging that is:
* appended and immutable (or at least tamper-evident)
* tenant-partitioned
* designed for retention policy and export
* includes model/tool calls at the policy-decision level (not necessarily full raw prompts if sensitive—hashes and structured metadata can work depending on requirements)

This is where AI RMF-style “measure/manage” becomes operational rather than aspirational. citeturn9search7turn9search18

### Add deployment options that reduce procurement friction

Your current approach (Docker worker, SQL migrations) is a good starting point. If your target is enterprise, you typically need at least two deployment postures:

1) **SaaS multi-tenant** (what you’re doing now) with published trust posture and controls.  
2) **Private deployment** option (single-tenant, dedicated environment, or “customer cloud”) for customers who cannot onboard your SaaS stack.

The reason is simple: even with SOC 2/ISO artifacts from Vercel/Fly/Supabase, some buyers will still require private networking/data residency constraints. Those vendors provide tooling and statements that can support such conversations, but your product must be designed to operate in those constraints. citeturn4view0turn6view2turn3view0

## How to position this in-market so it doesn’t get “wrapper-commoditized”

The way you avoid the “free LLM / freelancer replacement” trap is to avoid selling “proposal generation.” That’s a feature. You sell **governed agent execution for revenue workflows**.

A credible enterprise positioning for what you’ve built, based on what’s visible:

* **Tenant-isolated proposal intelligence pipeline** (RLS-first, multi-tenant schema)  
* **Operator controls** (kill switch; bounded job system; spend/rate caps)  
* **Auditability** (agent runs as first-class records; explainable steps; exportable evidence)  
* **Integration surface** (your job types hint at extract→generate workflows; expand to CRM/CPQ with strict tool gating)

Talk like an enterprise platform team talks: “We reduce OWASP-class agent risks and produce audit evidence,” not “we generate better proposals.” OWASP explicitly frames categories (prompt injection, insecure output handling) that map directly to agent workflow safety claims, so these are legible to security teams. citeturn9search1turn9search8

If you want to go one level higher, align to AI governance standards language. ISO/IEC 42001 is explicitly about an AI management system (AIMS) lifecycle, which is increasingly used as a vocabulary for AI governance programs. citeturn9search9turn9search13 You don’t need certification immediately; you need the *conceptual alignment* and evidence artifacts.

## Conclusion and recommended next steps

Your current implementation direction is fundamentally aligned with “enterprise-shaped” AI: multi-tenancy enforced at the data layer, asynchronous agent execution, and explicit safety controls (kill switches). That already differentiates you from the commodity wrapper category.

The next steps that most increase enterprise adoptability—fastest—are:

1) Build a control map that ties your mitigations to OWASP LLM Top 10 categories and AI RMF lifecycle functions; use it as your security review narrative. citeturn9search1turn9search0turn9search7  
2) Make kill switches and tool gating enforceable at runtime with audit logs (tenant/user/system scopes) so you can respond to incidents credibly. citeturn9search18turn9search8  
3) Prove tenant isolation beyond RLS by eliminating bypass paths (service role discipline, tenant-aware caching, automated cross-tenant tests) and documenting your shared responsibility boundary. citeturn3view0turn4view0  
4) Add explicit prompt-injection defenses for both user prompts and document/retrieval ingestion; treat external text as adversarial by default. citeturn9search2turn9search14  
5) Prepare a procurement-ready evidence pack: data-flow diagram, retention and deletion policy, logging/audit design, vendor trust links (Vercel/Fly/Supabase/Sentry), and a private deployment option roadmap. citeturn4view2turn6view0turn3view1turn5view2

## Sources and URLs

```text
https://www.reuters.com/business/database-startup-supabase-notches-5-billion-valuation-funding-round-2025-10-03/
https://supabase.com/docs/guides/security/soc-2-compliance
https://supabase.com/security

https://vercel.com/docs/security/compliance
https://vercel.com/kb/guide/is-vercel-soc-2-compliant
https://security.vercel.com/

https://sentry.io/security/
https://sentry.io/trust/

https://fly.io/security/
https://fly.io/docs/security/security-at-fly-io/
https://fly.io/docs/about/healthcare/

https://www.anthropic.com/news/anthropic-raises-30-billion-series-g-funding-380-billion-post-money-valuation
https://trust.anthropic.com/

https://owasp.org/www-project-top-10-for-large-language-model-applications/
https://genai.owasp.org/llmrisk2023-24/llm02-insecure-output-handling/
https://nvlpubs.nist.gov/nistpubs/ai/nist.ai.100-1.pdf
https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf

https://learn.microsoft.com/en-us/azure/ai-services/content-safety/concepts/jailbreak-detection
https://techcommunity.microsoft.com/blog/-/better-detecting-cross-prompt-injection-attacks-introducing/4458404
https://www.iso.org/standard/42001
https://aws.amazon.com/blogs/security/ai-lifecycle-risk-management-iso-iec-420012023-for-ai-governance/
```