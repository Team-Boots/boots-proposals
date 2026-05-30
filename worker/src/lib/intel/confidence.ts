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
  google_business: 0.7,
  prospect_research: 0.65,
  linkedin: 0.6,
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
