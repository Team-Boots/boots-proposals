# Boots Portal — Confidence Scoring & Industry Intel Packs PRD

## Recommended Repo Placement

Place this file here:

```bash
/docs/prd-confidence-scoring-and-industry-intel.md
```

Optional supporting implementation files should go here:

```bash
/lib/intel/confidence.ts
/lib/intel/industry-packs.ts
/lib/intel/types.ts
/prompts/client-intel/extract-intel.md
/tasks/client-intel/06-confidence-scoring.md
/tasks/client-intel/07-industry-packs.md
```

---

## Product Objective

Build a deterministic confidence scoring system and industry-specific intelligence packs for Boots Portal smart proposals.

The system must help Boots answer:

- How reliable is this client intel?
- What evidence supports it?
- Is it explicit or inferred?
- Is it safe to use in a proposal?
- Does this industry require special checks?
- Should a human approve before generation?

---

## Core Product Rule

```text
Confidence is not how strongly the LLM believes something.
Confidence is how much verified, high-trust, non-contradictory evidence supports the output.
```

Boots must never treat inferred information the same as explicit facts.

---

## Non-Negotiable Guardrails

1. Low-confidence intel cannot silently enter proposal generation.
2. Inferred intel must be clearly labeled.
3. High-risk intel requires human approval.
4. Industry-specific risk rules must affect confidence.
5. Users must be able to approve, reject, or override findings.
6. Proposal generation must use approved snapshots, not live scraped data.

---

## Type Definitions

Create this file:

```bash
/lib/intel/types.ts
```

```ts
export type SourceType =
  | "meeting_notes"
  | "uploaded_doc"
  | "crm"
  | "past_proposal"
  | "website"
  | "linkedin"
  | "manual_entry"
  | "inferred";

export type ConfidenceLabel = "low" | "medium" | "high";

export type RiskSeverity = "low" | "medium" | "high";

export type ClientIntelCategory =
  | "company_profile"
  | "pain_signal"
  | "voice"
  | "buying_context"
  | "opportunity_fit"
  | "risk"
  | "missing_info";

export type ClientIntelFinding = {
  id?: string;
  category: ClientIntelCategory;
  finding: string;
  evidence?: string;
  sourceType: SourceType;
  confidence?: number;
  isInferred: boolean;
  riskSeverity?: RiskSeverity;
  requiresHumanApproval?: boolean;
};

export type ConfidenceFactors = {
  sourceTrust: number;
  sourceCount: number;
  consistencyScore: number;
  completenessScore: number;
  recencyScore: number;
  inferencePenalty: number;
  riskPenalty: number;
};

export type ConfidenceOutput = {
  score: number;
  label: ConfidenceLabel;
  reasoning: string[];
  blockers: string[];
  requiresHumanApproval: boolean;
};

export type IndustryIntelPack = {
  id: string;
  name: string;
  description: string;
  requiredFields: string[];
  painPointPatterns: string[];
  riskPatterns: string[];
  proposalStructure: {
    requiredSections: string[];
    optionalSections: string[];
  };
  complianceRules: string[];
  toneDefaults: string;
  pricingConsiderations: string[];
  disallowedAssumptions: string[];
};
```

---

## Confidence Scoring Logic

Create this file:

```bash
/lib/intel/confidence.ts
```

```ts
import type {
  ClientIntelFinding,
  ConfidenceFactors,
  ConfidenceLabel,
  ConfidenceOutput,
  SourceType,
} from "./types";

const SOURCE_TRUST: Record<SourceType, number> = {
  meeting_notes: 1.0,
  uploaded_doc: 0.95,
  crm: 0.9,
  past_proposal: 0.85,
  manual_entry: 0.85,
  website: 0.7,
  linkedin: 0.6,
  inferred: 0.4,
};

const CONFIDENCE_WEIGHTS = {
  sourceTrust: 0.3,
  consistencyScore: 0.25,
  completenessScore: 0.2,
  sourceCount: 0.1,
  recencyScore: 0.05,
  inferencePenalty: 0.2,
  riskPenalty: 0.2,
};

export const APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD = 0.75;
export const BLOCKING_CONFIDENCE_THRESHOLD = 0.5;

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function getConfidenceLabel(score: number): ConfidenceLabel {
  if (score < BLOCKING_CONFIDENCE_THRESHOLD) return "low";
  if (score < APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD) return "medium";
  return "high";
}

function calculateRiskPenalty(finding: ClientIntelFinding): number {
  if (!finding.riskSeverity) return 0;

  switch (finding.riskSeverity) {
    case "high":
      return 0.4;
    case "medium":
      return 0.25;
    case "low":
      return 0.1;
    default:
      return 0;
  }
}

export function calculateFindingConfidence(input: {
  finding: ClientIntelFinding;
  sourceCount?: number;
  consistencyScore?: number;
  completenessScore?: number;
  recencyScore?: number;
}): ConfidenceOutput {
  const {
    finding,
    sourceCount = 1,
    consistencyScore = 1,
    completenessScore = 1,
    recencyScore = 1,
  } = input;

  const sourceTrust = SOURCE_TRUST[finding.sourceType] ?? 0.5;
  const normalizedSourceCount = clamp(sourceCount / 3);
  const inferencePenalty = finding.isInferred ? 0.25 : 0;
  const riskPenalty = calculateRiskPenalty(finding);

  const factors: ConfidenceFactors = {
    sourceTrust,
    sourceCount: normalizedSourceCount,
    consistencyScore: clamp(consistencyScore),
    completenessScore: clamp(completenessScore),
    recencyScore: clamp(recencyScore),
    inferencePenalty,
    riskPenalty,
  };

  const rawScore =
    factors.sourceTrust * CONFIDENCE_WEIGHTS.sourceTrust +
    factors.consistencyScore * CONFIDENCE_WEIGHTS.consistencyScore +
    factors.completenessScore * CONFIDENCE_WEIGHTS.completenessScore +
    factors.sourceCount * CONFIDENCE_WEIGHTS.sourceCount +
    factors.recencyScore * CONFIDENCE_WEIGHTS.recencyScore -
    factors.inferencePenalty * CONFIDENCE_WEIGHTS.inferencePenalty -
    factors.riskPenalty * CONFIDENCE_WEIGHTS.riskPenalty;

  const score = clamp(Number(rawScore.toFixed(2)));
  const label = getConfidenceLabel(score);

  const reasoning: string[] = [];
  const blockers: string[] = [];

  reasoning.push(`Source trust: ${sourceTrust}`);

  if (finding.isInferred) {
    reasoning.push("Finding is inferred, not explicit.");
  }

  if (finding.riskSeverity) {
    reasoning.push(`Risk severity: ${finding.riskSeverity}`);
  }

  if (score < BLOCKING_CONFIDENCE_THRESHOLD) {
    blockers.push("Confidence is too low for proposal generation.");
  }

  if (finding.riskSeverity === "high") {
    blockers.push("High-risk finding requires human approval.");
  }

  const requiresHumanApproval =
    score < APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD ||
    finding.isInferred ||
    finding.riskSeverity === "medium" ||
    finding.riskSeverity === "high" ||
    finding.requiresHumanApproval === true;

  return {
    score,
    label,
    reasoning,
    blockers,
    requiresHumanApproval,
  };
}

export function calculateCompletenessScore(input: {
  requiredFields: string[];
  presentFields: string[];
}): number {
  const { requiredFields, presentFields } = input;

  if (requiredFields.length === 0) return 1;

  const present = requiredFields.filter((field) =>
    presentFields.includes(field)
  ).length;

  return clamp(Number((present / requiredFields.length).toFixed(2)));
}
```

---

## Industry Intel Packs

Create this file:

```bash
/lib/intel/industry-packs.ts
```

```ts
import type { IndustryIntelPack } from "./types";

export const MED_SPA_PACK: IndustryIntelPack = {
  id: "med_spa",
  name: "Med Spa",
  description:
    "Client intelligence rules for med spas, aesthetics clinics, wellness clinics, and cosmetic service providers.",
  requiredFields: [
    "services_offered",
    "target_clients",
    "location",
    "compliance_needs",
    "booking_process",
  ],
  painPointPatterns: [
    "no-show appointments",
    "lead follow-up delays",
    "low booking conversion",
    "manual scheduling",
    "membership retention",
    "slow consultation follow-up",
  ],
  riskPatterns: [
    "medical claims",
    "before/after guarantees",
    "FDA language misuse",
    "HIPAA-sensitive data",
    "treatment outcome guarantees",
  ],
  proposalStructure: {
    requiredSections: [
      "executive_summary",
      "client_goals",
      "recommended_solution",
      "scope_of_work",
      "compliance_notes",
      "timeline",
      "pricing",
      "next_steps",
    ],
    optionalSections: [
      "membership_strategy",
      "lead_follow_up_workflow",
      "no_show_reduction_plan",
      "sms_campaign_strategy",
    ],
  },
  complianceRules: [
    "Do not guarantee medical, cosmetic, or treatment outcomes.",
    "Avoid unsupported before-and-after claims.",
    "Do not include protected health information in proposal examples.",
    "Flag HIPAA-sensitive workflows for human review.",
  ],
  toneDefaults: "luxury, clinical, local, polished, trust-building",
  pricingConsiderations: [
    "package pricing",
    "membership models",
    "consultation follow-up automation",
    "monthly retainer options",
  ],
  disallowedAssumptions: [
    "guaranteed patient results",
    "guaranteed revenue lift",
    "medical advice",
    "treatment recommendations",
  ],
};

export const HOME_SERVICES_PACK: IndustryIntelPack = {
  id: "home_services",
  name: "Home Services",
  description:
    "Client intelligence rules for HVAC, plumbing, electrical, roofing, landscaping, and local service businesses.",
  requiredFields: [
    "service_area",
    "job_type",
    "urgency",
    "property_type",
    "estimate_process",
  ],
  painPointPatterns: [
    "missed calls",
    "slow quote turnaround",
    "manual scheduling",
    "after-hours inquiries",
    "lost leads",
    "technician dispatch delays",
  ],
  riskPatterns: [
    "final cost without inspection",
    "unsafe repair advice",
    "warranty assumptions",
    "scope gaps",
  ],
  proposalStructure: {
    requiredSections: [
      "executive_summary",
      "problem_statement",
      "recommended_solution",
      "scope_of_work",
      "assumptions",
      "timeline",
      "pricing_or_estimate_range",
      "next_steps",
    ],
    optionalSections: [
      "emergency_response_plan",
      "maintenance_plan",
      "lead_capture_workflow",
      "dispatch_automation",
    ],
  },
  complianceRules: [
    "Do not provide final pricing when inspection is required.",
    "Do not provide unsafe repair guidance.",
    "Include assumptions when scope depends on property conditions.",
  ],
  toneDefaults: "practical, trustworthy, local, clear, direct",
  pricingConsiderations: [
    "flat rate vs estimate",
    "inspection required",
    "emergency pricing",
    "maintenance agreements",
  ],
  disallowedAssumptions: [
    "final cost without inspection",
    "guaranteed same-day availability",
    "warranty coverage without documentation",
  ],
};

export const REAL_ESTATE_PACK: IndustryIntelPack = {
  id: "real_estate",
  name: "Real Estate",
  description:
    "Client intelligence rules for real estate agents, brokerages, property managers, and related service firms.",
  requiredFields: [
    "market_area",
    "client_type",
    "property_type",
    "transaction_goal",
    "timeline",
  ],
  painPointPatterns: [
    "lead follow-up",
    "listing presentation quality",
    "buyer communication",
    "manual paperwork",
    "slow response time",
    "client education",
  ],
  riskPatterns: [
    "legal advice",
    "fair housing risk",
    "financial guarantees",
    "market performance guarantees",
  ],
  proposalStructure: {
    requiredSections: [
      "executive_summary",
      "client_goals",
      "market_context",
      "recommended_solution",
      "scope_of_work",
      "timeline",
      "pricing",
      "next_steps",
    ],
    optionalSections: [
      "listing_marketing_plan",
      "lead_nurture_workflow",
      "client_communication_plan",
      "document_automation_plan",
    ],
  },
  complianceRules: [
    "Do not provide legal advice.",
    "Avoid fair housing-sensitive assumptions.",
    "Do not guarantee sale price, appreciation, or transaction outcomes.",
  ],
  toneDefaults: "professional, local, polished, confidence-building",
  pricingConsiderations: [
    "commission-sensitive language",
    "service packages",
    "marketing add-ons",
    "retainer or project fee options",
  ],
  disallowedAssumptions: [
    "guaranteed sale price",
    "guaranteed days on market",
    "legal advice",
    "buyer financial qualification assumptions",
  ],
};

export const AI_CONSULTING_PACK: IndustryIntelPack = {
  id: "ai_consulting",
  name: "AI Consulting",
  description:
    "Client intelligence rules for AI agencies, automation consultants, and technical service providers.",
  requiredFields: [
    "business_goal",
    "current_tools",
    "data_sources",
    "approval_process",
    "risk_tolerance",
  ],
  painPointPatterns: [
    "manual workflows",
    "slow response time",
    "data silos",
    "repetitive admin work",
    "lead handling gaps",
    "reporting delays",
  ],
  riskPatterns: [
    "overpromising AI capability",
    "privacy risk",
    "unsupported automation",
    "no human approval",
    "unclear data access",
  ],
  proposalStructure: {
    requiredSections: [
      "executive_summary",
      "current_state",
      "recommended_solution",
      "system_scope",
      "governance_and_controls",
      "implementation_plan",
      "pricing",
      "next_steps",
    ],
    optionalSections: [
      "agent_governance_plan",
      "human_in_the_loop_design",
      "integration_map",
      "risk_register",
    ],
  },
  complianceRules: [
    "Do not imply full autonomy without human approval if risk exists.",
    "Flag sensitive data workflows.",
    "Avoid unsupported ROI guarantees.",
    "Document assumptions and exclusions clearly.",
  ],
  toneDefaults: "credible, strategic, plain-language, operator-focused",
  pricingConsiderations: [
    "discovery fee",
    "implementation fee",
    "monthly support retainer",
    "governance add-on",
  ],
  disallowedAssumptions: [
    "guaranteed ROI",
    "fully autonomous decisions",
    "unverified system access",
    "compliance readiness without review",
  ],
};

export const INDUSTRY_INTEL_PACKS: IndustryIntelPack[] = [
  MED_SPA_PACK,
  HOME_SERVICES_PACK,
  REAL_ESTATE_PACK,
  AI_CONSULTING_PACK,
];

export function getIndustryPack(id: string): IndustryIntelPack | undefined {
  return INDUSTRY_INTEL_PACKS.find((pack) => pack.id === id);
}
```

---

## Industry Pack Application Logic

Optional file:

```bash
/lib/intel/apply-industry-pack.ts
```

```ts
import type { ClientIntelFinding, IndustryIntelPack } from "./types";

export function applyIndustryPack(input: {
  pack: IndustryIntelPack;
  findings: ClientIntelFinding[];
  presentFields: string[];
}) {
  const { pack, findings, presentFields } = input;

  const missingRequiredFields = pack.requiredFields.filter(
    (field) => !presentFields.includes(field)
  );

  const riskFindings = findings.map((finding) => {
    const matchedRisk = pack.riskPatterns.some((pattern) =>
      finding.finding.toLowerCase().includes(pattern.toLowerCase())
    );

    if (!matchedRisk) return finding;

    return {
      ...finding,
      riskSeverity: finding.riskSeverity ?? "medium",
      requiresHumanApproval: true,
    } satisfies ClientIntelFinding;
  });

  return {
    findings: riskFindings,
    missingRequiredFields,
    recommendedProposalStructure: pack.proposalStructure,
    complianceRules: pack.complianceRules,
    toneDefaults: pack.toneDefaults,
  };
}
```

---

## Worker Integration Concept

The client intel worker should run in this order:

```text
collect_sources
→ extract_intel
→ apply_industry_pack
→ score_intel
→ save_findings
→ wait_for_human_review
→ write_approved_memory
→ build_context_snapshot
→ generate_proposal
```

Do not write to memory before review.

Do not generate proposals from unsnapshotted live intel.

---

## API Behavior Requirements

### `POST /api/client-intel/start`

Should accept:

```ts
{
  proposalId: string;
  clientId?: string;
  industryPackId?: string;
  sourcesRequested: SourceType[];
  websiteScanApproved?: boolean;
}
```

Rules:

- If `website` is included, `websiteScanApproved` must be true.
- If `industryPackId` is inferred by the system, user confirmation is required.
- Create a `client_intel_run`.
- Queue `collect_sources` job.

---

### `POST /api/client-intel/findings/:id/approve`

Rules:

- Only authenticated org users can approve.
- Approved findings may be written to memory later.
- Approval must store `approved_at` and `approved_by`.

---

### `POST /api/proposals/:id/context-snapshot`

Rules:

- Build from approved deal brief.
- Include approved business memory.
- Include approved client memory.
- Include approved client intel findings.
- Save frozen JSON snapshot.
- Proposal generation must use this snapshot.

---

## Human-in-the-Loop Rules

Human approval is required for:

- Inferred findings
- Confidence below `0.75`
- Medium or high risk findings
- Industry compliance flags
- Budget assumptions
- Timeline assumptions
- Pricing recommendations
- Legal, medical, financial, or regulated claims

Human approval is not required for:

- User-entered client name
- User-entered website
- Uploaded notes
- Explicit facts from user-approved documents

Even when approval is not required, the UI should still allow correction.

---

## UI Requirements

The Client Intel Review screen should show findings grouped by category.

Each finding should display:

- Finding
- Evidence
- Source type
- Confidence score
- Confidence label
- Explicit vs inferred
- Risk severity
- Approve / reject actions

Example UI copy:

```text
Boots found 18 client insights.
Approve what Boots should remember and use for this proposal.
```

For medium confidence:

```text
This looks useful, but Boots needs your approval before using it.
```

For low confidence:

```text
Boots is not confident enough to use this without correction.
```

For high risk:

```text
This may affect legal, medical, financial, or compliance-sensitive language. Human approval required.
```

---

## LLM Prompt Contract

Create or update:

```bash
/prompts/client-intel/extract-intel.md
```

```text
You are extracting structured client intelligence for proposal generation.

Rules:
- Do not invent facts.
- Separate explicit facts from inferred observations.
- Provide evidence for every finding when available.
- Assign confidence from 0 to 1.
- Flag regulated, sensitive, or risky claims.
- Do not write directly to memory.
- Do not make pricing, legal, medical, or financial assumptions.
- Output JSON only.

Return JSON in this shape:

{
  "findings": [
    {
      "category": "company_profile | pain_signal | voice | buying_context | opportunity_fit | risk | missing_info",
      "finding": "",
      "evidence": "",
      "sourceType": "meeting_notes | uploaded_doc | crm | past_proposal | website | linkedin | manual_entry | inferred",
      "confidence": 0,
      "isInferred": false,
      "riskSeverity": null,
      "requiresHumanApproval": false,
      "recommendedMemoryWrite": true
    }
  ],
  "missingInfo": [],
  "overallConfidence": 0
}
```

---

## Codex Task File — Confidence Scoring

Create:

```bash
/tasks/client-intel/06-confidence-scoring.md
```

```md
# Task 06 — Confidence Scoring

## Goal
Implement deterministic confidence scoring for client intel findings.

## Files
- /lib/intel/types.ts
- /lib/intel/confidence.ts

## Requirements
- Confidence must be based on source trust, consistency, completeness, source count, recency, inference penalty, and risk penalty.
- Inferred findings must receive a penalty.
- High-risk findings must require human approval.
- Low-confidence findings must block proposal generation.

## Acceptance Criteria
- calculateFindingConfidence returns score, label, reasoning, blockers, and requiresHumanApproval.
- Scores are deterministic.
- No LLM-generated confidence can override deterministic scoring.
```

---

## Codex Task File — Industry Packs

Create:

```bash
/tasks/client-intel/07-industry-packs.md
```

```md
# Task 07 — Industry Intel Packs

## Goal
Add industry-specific intelligence packs for proposal generation.

## Files
- /lib/intel/industry-packs.ts
- /lib/intel/apply-industry-pack.ts

## Initial Packs
- Med Spa
- Home Services
- Real Estate
- AI Consulting

## Requirements
- Each pack must define required fields, pain point patterns, risk patterns, proposal structure, compliance rules, tone defaults, pricing considerations, and disallowed assumptions.
- Industry pack selection must require user confirmation if inferred.
- Missing required industry fields should reduce confidence.
- Risk patterns should require human approval.

## Acceptance Criteria
- getIndustryPack returns a pack by id.
- applyIndustryPack flags risk findings.
- Missing required fields are returned for UI display.
- Proposal generation can consume pack proposal structure.
```

---

## Build Order

Use this order:

```text
1. Add /lib/intel/types.ts
2. Add /lib/intel/confidence.ts
3. Add tests for confidence scoring
4. Add /lib/intel/industry-packs.ts
5. Add /lib/intel/apply-industry-pack.ts
6. Wire scoring into client intel worker
7. Display score and reasoning in review UI
8. Use approved snapshot for proposal generation
```

---

## Strategic Product Positioning

This feature supports the core Boots Portal positioning:

```text
Boots understands the client before writing the proposal.
```

PandaDoc helps users send documents.

Boots helps users understand the deal, validate the assumptions, and generate safer, smarter proposals with memory and human approval.

---

## Final Implementation Rule

```text
If Boots cannot explain why a finding is true, where it came from, and whether it was approved, Boots should not use it in a proposal.
```
