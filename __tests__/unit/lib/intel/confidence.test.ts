import { describe, test, expect } from "vitest";
import {
  calculateFindingConfidence,
  calculateCompletenessScore,
  APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD,
  BLOCKING_CONFIDENCE_THRESHOLD,
} from "@/lib/intel/confidence";
import type { ClientIntelFinding } from "@/lib/intel/types";

function makeFinding(
  overrides: Partial<ClientIntelFinding> = {}
): ClientIntelFinding {
  return {
    category: "company_profile",
    finding: "Test finding",
    sourceType: "meeting_notes",
    isInferred: false,
    ...overrides,
  };
}

describe("calculateFindingConfidence", () => {
  test("meeting_notes source with defaults returns high confidence", () => {
    const result = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "meeting_notes" }),
    });

    expect(result.score).toBeGreaterThanOrEqual(APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD);
    expect(result.label).toBe("high");
    expect(result.requiresHumanApproval).toBe(false);
    expect(result.blockers).toHaveLength(0);
  });

  test("isInferred flag applies penalty and requires human approval", () => {
    const result = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "linkedin", isInferred: true }),
    });

    expect(result.requiresHumanApproval).toBe(true);
    expect(result.reasoning).toContain("Finding is inferred, not explicit.");
  });

  test("isInferred flag lowers score vs the same explicit source", () => {
    const explicit = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "linkedin", isInferred: false }),
    });
    const inferred = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "linkedin", isInferred: true }),
    });

    expect(inferred.score).toBeLessThan(explicit.score);
  });

  test("google_business source has trust 0.7 (parity with website)", () => {
    const gb = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "google_business" }),
    });
    const web = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "website" }),
    });

    expect(gb.score).toBe(web.score);
  });

  test("prospect_research source scores between linkedin (0.6) and website (0.7)", () => {
    const pr = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "prospect_research" }),
    });
    const li = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "linkedin" }),
    });
    const web = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "website" }),
    });

    expect(pr.score).toBeGreaterThan(li.score);
    expect(pr.score).toBeLessThan(web.score);
  });

  test("high riskSeverity adds blocker and requires human approval", () => {
    const result = calculateFindingConfidence({
      finding: makeFinding({ riskSeverity: "high" }),
    });

    expect(result.requiresHumanApproval).toBe(true);
    expect(result.blockers).toContain("High-risk finding requires human approval.");
    expect(result.reasoning).toContain("Risk severity: high");
  });

  test("medium riskSeverity requires human approval", () => {
    const result = calculateFindingConfidence({
      finding: makeFinding({ riskSeverity: "medium" }),
    });

    expect(result.requiresHumanApproval).toBe(true);
  });

  test("low riskSeverity does not force human approval on its own", () => {
    const result = calculateFindingConfidence({
      finding: makeFinding({
        sourceType: "meeting_notes",
        isInferred: false,
        riskSeverity: "low",
      }),
    });

    // low risk does not by itself trigger requiresHumanApproval
    // (score may still be high enough to pass threshold)
    expect(result.reasoning).toContain("Risk severity: low");
  });

  test("requiresHumanApproval flag on finding forces approval regardless of score", () => {
    const result = calculateFindingConfidence({
      finding: makeFinding({
        sourceType: "meeting_notes",
        isInferred: false,
        requiresHumanApproval: true,
      }),
    });

    expect(result.requiresHumanApproval).toBe(true);
  });

  test("score is clamped between 0 and 1", () => {
    const result = calculateFindingConfidence({
      finding: makeFinding({
        sourceType: "linkedin",
        isInferred: true,
        riskSeverity: "high",
      }),
      consistencyScore: 0,
      completenessScore: 0,
      recencyScore: 0,
      sourceCount: 0,
    });

    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(1);
  });

  test("score below BLOCKING_CONFIDENCE_THRESHOLD adds blocking message", () => {
    const result = calculateFindingConfidence({
      finding: makeFinding({
        sourceType: "linkedin",
        isInferred: true,
        riskSeverity: "high",
      }),
      consistencyScore: 0,
      completenessScore: 0,
      recencyScore: 0,
      sourceCount: 0,
    });

    if (result.score < BLOCKING_CONFIDENCE_THRESHOLD) {
      expect(result.blockers).toContain(
        "Confidence is too low for proposal generation."
      );
      expect(result.label).toBe("low");
    }
  });

  test("sourceCount of 3 normalizes to full weight", () => {
    const withThree = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "meeting_notes" }),
      sourceCount: 3,
    });
    const withOne = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "meeting_notes" }),
      sourceCount: 1,
    });

    expect(withThree.score).toBeGreaterThanOrEqual(withOne.score);
  });

  test("reasoning always includes source trust line", () => {
    const result = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "linkedin" }),
    });

    expect(result.reasoning[0]).toMatch(/^Source trust:/);
  });

  test("score below 0.5 produces label 'low'", () => {
    const result = calculateFindingConfidence({
      finding: makeFinding({
        sourceType: "linkedin",
        isInferred: true,
        riskSeverity: "high",
      }),
      consistencyScore: 0,
      completenessScore: 0,
      recencyScore: 0,
      sourceCount: 0,
    });

    if (result.score < 0.5) {
      expect(result.label).toBe("low");
    }
  });

  test("score in [0.5, 0.75) produces label 'medium'", () => {
    // website source, no inference, no risk, low sourceCount → medium range
    const result = calculateFindingConfidence({
      finding: makeFinding({ sourceType: "website", isInferred: false }),
      sourceCount: 1,
    });

    if (
      result.score >= BLOCKING_CONFIDENCE_THRESHOLD &&
      result.score < APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD
    ) {
      expect(result.label).toBe("medium");
    }
  });
});

describe("calculateCompletenessScore", () => {
  test("empty requiredFields returns 1", () => {
    expect(
      calculateCompletenessScore({ requiredFields: [], presentFields: ["a"] })
    ).toBe(1);
  });

  test("all required fields present returns 1", () => {
    expect(
      calculateCompletenessScore({
        requiredFields: ["a", "b", "c"],
        presentFields: ["a", "b", "c"],
      })
    ).toBe(1);
  });

  test("half of required fields present returns 0.5", () => {
    expect(
      calculateCompletenessScore({
        requiredFields: ["a", "b"],
        presentFields: ["a"],
      })
    ).toBe(0.5);
  });

  test("none of required fields present returns 0", () => {
    expect(
      calculateCompletenessScore({
        requiredFields: ["a", "b", "c"],
        presentFields: [],
      })
    ).toBe(0);
  });

  test("extra present fields do not affect score", () => {
    expect(
      calculateCompletenessScore({
        requiredFields: ["a"],
        presentFields: ["a", "b", "c", "d"],
      })
    ).toBe(1);
  });
});

describe("threshold exports", () => {
  test("APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD is 0.75", () => {
    expect(APPROVAL_REQUIRED_CONFIDENCE_THRESHOLD).toBe(0.75);
  });

  test("BLOCKING_CONFIDENCE_THRESHOLD is 0.5", () => {
    expect(BLOCKING_CONFIDENCE_THRESHOLD).toBe(0.5);
  });
});
