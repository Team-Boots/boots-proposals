export type SourceType =
  | "meeting_notes"
  | "uploaded_doc"
  | "crm"
  | "past_proposal"
  | "website"
  | "linkedin"
  | "google_business"
  | "manual_entry"
  | "prospect_research";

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
