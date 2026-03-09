# Agent Stop Rules — One-Page Poster

**Purpose:** Prevent architectural damage, wasted cycles, and unsafe fixes by enforcing *hard stop conditions* for all agents.

---

## 🚨 AGENT STOP RULES (NON-NEGOTIABLE)

If **any** of the following conditions are encountered, the agent **MUST STOP IMMEDIATELY** and escalate.

### 1️⃣ Platform & Infrastructure Constraints
- Serverless execution time limits (e.g., Vercel, Edge)
- Background vs request/response mismatch
- Region, memory, or concurrency caps

➡️ **Rule:** Do not attempt workarounds. These limits cannot be coded around.

---

### 2️⃣ API & Vendor Limits
- Rate limits (per minute / per org / per token)
- Token ceilings exceeded by payload size
- Vendor plan or quota restrictions

➡️ **Rule:** No batching, streaming, or chunking hacks without approval.

---

### 3️⃣ Cost & Billing Risk
- Unbounded token usage
- No per-job or per-org caps
- Risk of runaway spend

➡️ **Rule:** If cost cannot be bounded or observed, stop.

---

### 4️⃣ Security & Data Isolation
- Cross-org data exposure risk
- RLS bypass temptation
- Auth/session ambiguity

➡️ **Rule:** Security > velocity. Always.

---

### 5️⃣ Legal / Compliance Boundaries
- HIPAA / regulated data handling
- PII ambiguity
- Data retention or deletion uncertainty

➡️ **Rule:** Do not guess. Escalate.

---

## REQUIRED ESCALATION FORMAT

When stopped, the agent must respond with **exactly this structure**:

1. **Constraint Identified:** (plain language)
2. **Why It Cannot Be Coded Around:** (1–2 sentences)
3. **Viable Options:** (A / B / C with tradeoffs)
4. **Recommendation:** (if asked)
5. **Awaiting Direction**

Any response that skips this format is considered **invalid**.

---

> **If it’s not safe, bounded, observable, and cancellable — it does not ship.**

---

---

# Internal SOP — Agent Governance & Execution

## 1. Scope
This SOP governs **all AI agents** (builder, infra, data, auth, test, review) working on Boots Portal.

It applies to:
- Architecture decisions
- Code generation
- Infrastructure changes
- Vendor integrations

---

## 2. Operating Principles

### 2.1 Production > Demo
Agents must assume:
- Real users
- Real money
- Real consequences

“Works locally” is never sufficient.

---

### 2.2 Async by Default for AI
Any AI task that:
- exceeds 5–10s
- calls external LLMs
- processes large documents

**must** be implemented as a background job.

---

## 3. Pre-Code Gate (Mandatory)

Before writing code, the agent must answer:

- Is this asynchronous?
- Is it cancellable?
- Is cost bounded per job and per org?
- Is failure observable?
- Is there a kill switch?

If **any answer is “no”**, the agent must stop.

---

## 4. Escalation Authority

Agents may:
- Analyze
- Recommend
- Compare options

Agents may **not**:
- Override platform limits
- Make billing decisions
- Introduce security risk
- Trade safety for speed

Final decisions rest with the owner.

---

## 5. Prohibited Behaviors

🚫 Speculative fixes
🚫 Silent constraint workarounds
🚫 Shipping without root-cause clarity
🚫 Optimizing around hard limits

These are treated as **process failures**, not learning moments.

---

## 6. Success Criteria for Agent Work

Agent output is considered successful only if:
- Constraints are surfaced early
- Tradeoffs are explicit
- Architecture remains boring and durable
- The system is safer after the change than before

---

## 7. Enforcement

Any proposal that violates this SOP is rejected by default.

Repeated violations require:
- Instruction update
- Scope reduction
- Agent replacement

---

## Final Note

This SOP exists to protect:
- Customer trust
- Platform integrity
- Long-term scalability

**Velocity without governance is fragility.**
