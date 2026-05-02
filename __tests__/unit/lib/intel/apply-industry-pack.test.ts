import { describe, test, expect } from "vitest";
import {
  getIndustryPack,
  MED_SPA_PACK,
  INDUSTRY_INTEL_PACKS,
} from "@/lib/intel/industry-packs";
import { applyIndustryPack } from "@/lib/intel/apply-industry-pack";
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

describe("getIndustryPack", () => {
  test("returns med_spa pack", () => {
    const pack = getIndustryPack("med_spa");
    expect(pack).toBeDefined();
    expect(pack?.id).toBe("med_spa");
    expect(pack?.name).toBe("Med Spa");
  });

  test("returns home_services pack", () => {
    const pack = getIndustryPack("home_services");
    expect(pack).toBeDefined();
    expect(pack?.id).toBe("home_services");
  });

  test("returns real_estate pack", () => {
    const pack = getIndustryPack("real_estate");
    expect(pack).toBeDefined();
    expect(pack?.id).toBe("real_estate");
  });

  test("returns ai_consulting pack", () => {
    const pack = getIndustryPack("ai_consulting");
    expect(pack).toBeDefined();
    expect(pack?.id).toBe("ai_consulting");
  });

  test("returns undefined for unknown id", () => {
    expect(getIndustryPack("unknown_industry")).toBeUndefined();
    expect(getIndustryPack("")).toBeUndefined();
  });

  test("INDUSTRY_INTEL_PACKS contains all 4 packs", () => {
    expect(INDUSTRY_INTEL_PACKS).toHaveLength(4);
    const ids = INDUSTRY_INTEL_PACKS.map((p) => p.id);
    expect(ids).toContain("med_spa");
    expect(ids).toContain("home_services");
    expect(ids).toContain("real_estate");
    expect(ids).toContain("ai_consulting");
  });
});

describe("applyIndustryPack — risk pattern matching", () => {
  test("finding matching a risk pattern gets requiresHumanApproval and default medium severity", () => {
    const finding = makeFinding({
      finding: "Client mentioned HIPAA-sensitive data handling",
    });

    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [finding],
      presentFields: MED_SPA_PACK.requiredFields,
    });

    const flagged = result.findings[0];
    expect(flagged.requiresHumanApproval).toBe(true);
    expect(flagged.riskSeverity).toBe("medium");
  });

  test("finding with pre-existing high severity keeps high (not downgraded to medium)", () => {
    const finding = makeFinding({
      finding: "Client mentioned HIPAA-sensitive data handling",
      riskSeverity: "high",
    });

    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [finding],
      presentFields: MED_SPA_PACK.requiredFields,
    });

    expect(result.findings[0].riskSeverity).toBe("high");
    expect(result.findings[0].requiresHumanApproval).toBe(true);
  });

  test("finding with no risk pattern match is returned unchanged", () => {
    const finding = makeFinding({
      finding: "Client runs a busy booking calendar for facials",
    });

    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [finding],
      presentFields: MED_SPA_PACK.requiredFields,
    });

    expect(result.findings[0].requiresHumanApproval).toBeUndefined();
    expect(result.findings[0].riskSeverity).toBeUndefined();
  });

  test("only matching findings are upgraded in a mixed list", () => {
    const riskFinding = makeFinding({
      finding: "Proposal includes treatment outcome guarantees",
    });
    const safeFinding = makeFinding({
      finding: "Client books 40 appointments per week",
    });

    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [riskFinding, safeFinding],
      presentFields: MED_SPA_PACK.requiredFields,
    });

    expect(result.findings[0].requiresHumanApproval).toBe(true);
    expect(result.findings[1].requiresHumanApproval).toBeUndefined();
  });

  test("risk pattern matching is case-insensitive", () => {
    const finding = makeFinding({
      finding: "MEDICAL CLAIMS need to be reviewed",
    });

    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [finding],
      presentFields: MED_SPA_PACK.requiredFields,
    });

    expect(result.findings[0].requiresHumanApproval).toBe(true);
  });
});

describe("applyIndustryPack — missing required fields", () => {
  test("no presentFields returns all required fields as missing", () => {
    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [],
      presentFields: [],
    });

    expect(result.missingRequiredFields).toEqual(MED_SPA_PACK.requiredFields);
  });

  test("all required fields present returns empty missingRequiredFields", () => {
    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [],
      presentFields: MED_SPA_PACK.requiredFields,
    });

    expect(result.missingRequiredFields).toHaveLength(0);
  });

  test("partial presentFields returns only the missing ones", () => {
    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [],
      presentFields: ["services_offered", "location"],
    });

    expect(result.missingRequiredFields).toContain("target_clients");
    expect(result.missingRequiredFields).toContain("compliance_needs");
    expect(result.missingRequiredFields).toContain("booking_process");
    expect(result.missingRequiredFields).not.toContain("services_offered");
    expect(result.missingRequiredFields).not.toContain("location");
  });
});

describe("applyIndustryPack — structure output", () => {
  test("returns recommendedProposalStructure from the pack", () => {
    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [],
      presentFields: [],
    });

    expect(result.recommendedProposalStructure).toEqual(
      MED_SPA_PACK.proposalStructure
    );
    expect(
      result.recommendedProposalStructure.requiredSections
    ).toContain("compliance_notes");
  });

  test("returns complianceRules from the pack", () => {
    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [],
      presentFields: [],
    });

    expect(result.complianceRules).toEqual(MED_SPA_PACK.complianceRules);
    expect(result.complianceRules.length).toBeGreaterThan(0);
  });

  test("returns toneDefaults from the pack", () => {
    const result = applyIndustryPack({
      pack: MED_SPA_PACK,
      findings: [],
      presentFields: [],
    });

    expect(result.toneDefaults).toBe(MED_SPA_PACK.toneDefaults);
  });
});
