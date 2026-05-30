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
