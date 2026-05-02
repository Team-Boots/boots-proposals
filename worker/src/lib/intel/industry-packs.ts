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
