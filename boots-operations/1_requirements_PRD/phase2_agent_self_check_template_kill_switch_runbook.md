# Agent Self-Check Template

**Purpose:** Force agents to validate safety, scale readiness, and governance *before* proposing or shipping work.

This template must be completed **before any code, architecture change, or fix is delivered**.

---

## 🧠 AGENT SELF-CHECK (MANDATORY)

### 1. Task Summary
- **What am I being asked to do?**
- **What system or workflow does this affect?**

---

### 2. Execution Model Check

Answer **YES or NO**:

- Does this involve AI, LLMs, document parsing, or external APIs?
- Could this take longer than 5–10 seconds in production?
- Could this be triggered concurrently by multiple users?

➡️ If **YES** to any → this must use the **background job pattern**.

---

### 3. Safety & Governance Check

Answer **YES or NO**:

- Is execution cancellable mid-run?
- Is failure observable (logs, status, error surfaced)?
- Is cost bounded per job and per org?
- Is there a defined retry strategy?
- Is there a kill switch?

➡️ If **NO** to any → STOP and escalate.

---

### 4. Platform Constraints Check

- Are there known serverless execution limits involved?
- Are there API rate limits or token ceilings involved?
- Are vendor pricing tiers or quotas involved?

➡️ If **YES** → STOP and escalate using the required format.

---

### 5. Security & Data Isolation Check

- Does this touch authenticated data?
- Does it rely on RLS or org-scoped access?
- Is there any chance of cross-org leakage?

➡️ If uncertain → STOP. Security ambiguity is a stop condition.

---

### 6. Decision Authority Check

- Does this decision affect billing, infra, or security posture?

➡️ If **YES** → Agent may recommend options but may not decide.

---

### 7. Final Declaration (Required)

> I confirm that:
> - All stop rules have been evaluated
> - No speculative fixes are included
> - All constraints have been surfaced

**Status:** ☐ SAFE TO PROCEED ☐ STOP & ESCALATE

---

---

# Kill Switch Runbook

**Purpose:** Provide a clear, repeatable procedure to immediately stop unsafe or runaway AI execution.

Kill switches exist to protect:
- Customer trust
- Cost exposure
- Data integrity
- Platform availability

---

## 🚨 WHEN TO ACTIVATE A KILL SWITCH

Activate immediately if:

- Token or cost usage spikes unexpectedly
- Jobs are stuck in `running` state
- External API failures cascade
- Security or data isolation is in doubt
- Vendor outage or quota exhaustion occurs

Do **not** wait for confirmation.

---

## 🔌 KILL SWITCH TYPES

### 1️⃣ Job-Level Kill Switch

**Use when:** Single job misbehaves

**Actions:**
- Set job status → `cancelled`
- Terminate worker execution
- Record `cancel_reason`
- Notify user

**Impact:** Minimal, localized

---

### 2️⃣ Org-Level Kill Switch

**Use when:** One tenant causes risk or runaway cost

**Actions:**
- Disable AI features for org
- Block new job creation
- Allow in-flight jobs to finish or cancel
- Notify org owner

**Impact:** Contained to one org

---

### 3️⃣ Global Kill Switch

**Use when:** System-wide instability or vendor outage

**Actions:**
- Disable all AI job creation
- Halt workers
- Preserve existing data
- Display system status banner

**Impact:** Temporary global pause

---

## 🛠 HOW TO EXECUTE (Operational Steps)

### Step 1 — Identify Scope
- Job ID?
- Org ID?
- System-wide?

---

### Step 2 — Execute Switch

- Update control flag (`jobs`, `org_settings`, or `system_settings`)
- Confirm worker termination
- Log timestamp + reason

---

### Step 3 — Communicate

- Internal alert (logs / Slack / dashboard)
- User-facing message (clear, calm, factual)

---

### Step 4 — Stabilize

- Verify no new jobs start
- Verify costs stop increasing
- Monitor system health

---

### Step 5 — Post-Incident Review

Document:
- Trigger
- Impact
- Root cause
- Preventative change

No blame. Only fixes.

---

## 🧭 GUIDING PRINCIPLE

> **It is always acceptable to stop the system.
> It is never acceptable to let it fail silently.**

---

## Enforcement

Failure to use a kill switch when required is treated as a **process failure**.
