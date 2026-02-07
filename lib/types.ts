// Fallback categories if services haven't loaded yet
export const SERVICE_CATEGORIES = [
  'AI Chatbots & Assistants',
  'Voice AI Systems',
  'Workflow Automation',
  'Dashboards & Data Tools',
  'SMS & Marketing Engines',
  'Multi-Agent AI Platforms',
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export interface ServiceRecord {
  id: string;
  name: string;
  description: string;
  color: string;
  sort_order: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClientRecord {
  id: string;
  name: string;
  location: string;
  email: string;
  phone: string;
  service_category: string;
  notes: string;
  status: 'active' | 'lead' | 'archived';
  created_at: string;
  updated_at: string;
}

export interface ProposalImages {
  cover?: string;
  architecture?: string;
  about?: string;
}

export interface SummaryCard {
  icon: string; // SVG icon key
  title: string;
  text: string;
}

export interface FeatureCard {
  title: string;
  text: string;
}

export interface ArchBox {
  label: string;
  sub: string;
  type: 'compute' | 'ai' | 'storage' | 'external' | 'delivery';
  style?: string;
}

export interface ArchRow {
  boxes: ArchBox[];
}

export interface TechItem {
  name: string;
  role: string;
}

export interface TimelinePhase {
  phase: string;
  title: string;
  duration: string;
  details: string[];
  completed?: boolean;
}

export interface PricingRow {
  phase: string;
  includes: string;
  amount: string;
  note?: string;
}

export interface AboutStat {
  number: string;
  label: string;
}

export interface NextStep {
  title: string;
  text: string;
}

export interface ComparisonRow {
  capability: string;
  enterprise: string;
  boots: string;
}

export interface ProposalData {
  // Cover
  project_name: string;
  client_name: string;
  subtitle: string;
  prepared_for: string;
  cover_footer_text: string;
  date: string;
  version: string;

  // Client link
  client_id?: string;

  // Images
  images?: ProposalImages;

  // Sections (JSONB)
  executive_summary: {
    overview_paragraphs: string[];
    cards: SummaryCard[];
  };
  problem_section: {
    title: string;
    paragraphs: string[];
  };
  features: {
    intro: string;
    items: FeatureCard[];
  };
  architecture: {
    intro: string;
    rows: ArchRow[];
    note: string;
  };
  tech_stack: TechItem[];
  timeline: TimelinePhase[];
  pricing: {
    intro: string;
    rows: PricingRow[];
    total_label: string;
    total_amount: string;
    notes: string[];
  };
  about_section: {
    paragraphs: string[];
    stats: AboutStat[];
  };
  next_steps: {
    steps: NextStep[];
    footer: string;
  };

  // Optional sections
  comparison?: {
    intro: string;
    rows: ComparisonRow[];
  };
}

export interface ProposalRecord {
  id: string;
  slug: string | null;
  status: 'draft' | 'published' | 'archived';
  project_name: string;
  client_name: string;
  subtitle: string;
  prepared_for: string;
  cover_footer_text: string;
  date: string;
  version: string;
  client_id?: string;
  images?: ProposalImages;
  executive_summary: ProposalData['executive_summary'];
  problem_section: ProposalData['problem_section'];
  features: ProposalData['features'];
  architecture: ProposalData['architecture'];
  tech_stack: ProposalData['tech_stack'];
  timeline: ProposalData['timeline'];
  pricing: ProposalData['pricing'];
  about_section: ProposalData['about_section'];
  next_steps: ProposalData['next_steps'];
  comparison?: ProposalData['comparison'];
  created_at: string;
  updated_at: string;
}

export function recordToProposal(record: ProposalRecord): ProposalData {
  return {
    project_name: record.project_name,
    client_name: record.client_name,
    subtitle: record.subtitle,
    prepared_for: record.prepared_for,
    cover_footer_text: record.cover_footer_text,
    date: record.date,
    version: record.version,
    client_id: record.client_id,
    images: record.images,
    executive_summary: record.executive_summary,
    problem_section: record.problem_section,
    features: record.features,
    architecture: record.architecture,
    tech_stack: record.tech_stack,
    timeline: record.timeline,
    pricing: record.pricing,
    about_section: record.about_section,
    next_steps: record.next_steps,
    comparison: record.comparison,
  };
}

export function proposalToRecord(
  proposal: ProposalData
): Omit<ProposalRecord, 'id' | 'slug' | 'status' | 'created_at' | 'updated_at'> {
  return { ...proposal };
}

// ─── Contracts ───────────────────────────────────────────────

export const IP_OPTIONS = {
  A: 'Full Transfer — Client receives full ownership of all IP upon final payment.',
  B: 'Licensed — Provider retains ownership; Client receives perpetual, non-exclusive license.',
  C: 'Revenue Share — Provider retains ownership; Client receives usage rights with revenue-sharing terms.',
} as const;

export const MAINTENANCE_TIERS = {
  none: 'None',
  basic: 'Basic — $500/month',
  standard: 'Standard — $1,000/month',
  premium: 'Premium — $2,000/month',
} as const;

export const CONTRACT_STATUSES = ['draft', 'sent', 'signed', 'active', 'completed', 'cancelled'] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export interface ContractRecord {
  id: string;
  client_id: string | null;
  proposal_id: string | null;
  title: string;
  status: ContractStatus;
  effective_date: string;
  project_name: string;
  client_name: string;
  provider_name: string;
  scope_description: string;
  scope_deliverables: string[];
  payment_deposit: string;
  payment_prototype: string;
  payment_final: string;
  payment_methods: string;
  late_fee_terms: string;
  ip_option: 'A' | 'B' | 'C';
  ip_details: string;
  revision_rounds: number;
  revision_rate: string;
  timeline_days: string;
  prototype_review_days: number;
  maintenance_tier: 'none' | 'basic' | 'standard' | 'premium';
  maintenance_rate: string;
  confidentiality_years: number;
  termination_notice_days: number;
  governing_state: string;
  total_value: string;
  notes: string;
  signed_date: string | null;
  slug: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContractData {
  client_id: string | null;
  proposal_id: string | null;
  title: string;
  effective_date: string;
  project_name: string;
  client_name: string;
  provider_name: string;
  scope_description: string;
  scope_deliverables: string[];
  payment_deposit: string;
  payment_prototype: string;
  payment_final: string;
  payment_methods: string;
  late_fee_terms: string;
  ip_option: 'A' | 'B' | 'C';
  ip_details: string;
  revision_rounds: number;
  revision_rate: string;
  timeline_days: string;
  prototype_review_days: number;
  maintenance_tier: 'none' | 'basic' | 'standard' | 'premium';
  maintenance_rate: string;
  confidentiality_years: number;
  termination_notice_days: number;
  governing_state: string;
  total_value: string;
  notes: string;
  signed_date: string | null;
}

export function recordToContract(record: ContractRecord): ContractData {
  return {
    client_id: record.client_id,
    proposal_id: record.proposal_id,
    title: record.title,
    effective_date: record.effective_date,
    project_name: record.project_name,
    client_name: record.client_name,
    provider_name: record.provider_name,
    scope_description: record.scope_description,
    scope_deliverables: record.scope_deliverables || [],
    payment_deposit: record.payment_deposit,
    payment_prototype: record.payment_prototype,
    payment_final: record.payment_final,
    payment_methods: record.payment_methods,
    late_fee_terms: record.late_fee_terms,
    ip_option: record.ip_option,
    ip_details: record.ip_details,
    revision_rounds: record.revision_rounds,
    revision_rate: record.revision_rate,
    timeline_days: record.timeline_days,
    prototype_review_days: record.prototype_review_days,
    maintenance_tier: record.maintenance_tier,
    maintenance_rate: record.maintenance_rate,
    confidentiality_years: record.confidentiality_years,
    termination_notice_days: record.termination_notice_days,
    governing_state: record.governing_state,
    total_value: record.total_value,
    notes: record.notes,
    signed_date: record.signed_date,
  };
}

// ─── Templates ──────────────────────────────────────────────

export const TEMPLATE_TYPES = ['proposal', 'contract'] as const;
export type TemplateType = (typeof TEMPLATE_TYPES)[number];

export interface TemplateRecord {
  id: string;
  name: string;
  description: string;
  type: TemplateType;
  data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export function contractToRecord(
  contract: ContractData
): Omit<ContractRecord, 'id' | 'slug' | 'status' | 'created_at' | 'updated_at'> {
  return { ...contract };
}
