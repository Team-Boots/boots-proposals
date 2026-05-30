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
  org_id: string;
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
  org_id: string;
  name: string;
  location: string;
  email: string;
  phone: string;
  service_category: string;
  notes: string;
  status: 'active' | 'lead' | 'archived';
  type: 'Residential' | 'Commercial';
  company: string | null;
  website_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientQuote {
  id: string;
  org_id: string;
  client_id: string | null;
  status: 'pending' | 'accepted' | 'rejected';
  quote_type: 'Quote' | 'Proposal';
  service: string | null;
  service_description: string | null;
  discounted_quote: number | null;
  deposit_paid: boolean;
  photo_path: string | null;
  signature_path: string | null;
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

  // Template metadata
  sections_included?: string[];
  template_labels?: Partial<Record<string, string>>;
}

export interface ProposalRecord {
  id: string;
  org_id: string;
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
  sections_included?: string[];
  template_labels?: Partial<Record<string, string>>;
  // Phase 3 sections jsonb. Populated by dual-write on every save going
  // forward; legacy rows that haven't been touched since Phase 3 may be null
  // (until backfilled). Phase 4 read paths derive from legacy columns when
  // this is empty.
  sections?: import('./sections/types').SectionsArray;
  document_url?: string | null;
  brain_status?: 'queued' | 'processing' | 'content_generated' | 'failed' | null;
  generated_by_brain?: boolean;
  needs_human_review?: boolean;
  requirements_context?: string | null;
  is_rfp?: boolean;
  signed_at?: string | null;
  signature_path?: string | null;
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
    sections_included: record.sections_included,
    template_labels: record.template_labels,
  };
}

export function proposalToRecord(
  proposal: ProposalData
): Omit<ProposalRecord, 'id' | 'slug' | 'status' | 'created_at' | 'updated_at' | 'org_id'> {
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
  org_id: string;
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
  total_value_amount: number | null;
  notes: string;
  signed_date: string | null;
  signed_on: string | null;
  effective_on: string | null;
  slug: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContractData {
  client_id: string | null;
  proposal_id: string | null;
  title: string;
  effective_date: string;
  effective_on: string | null;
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
  total_value_amount: number | null;
  notes: string;
  signed_date: string | null;
  signed_on: string | null;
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
    total_value_amount: record.total_value_amount,
    notes: record.notes,
    signed_date: record.signed_date,
    signed_on: record.signed_on,
    effective_on: record.effective_on,
  };
}

export function contractToRecord(
  contract: ContractData
): Omit<ContractRecord, 'id' | 'slug' | 'status' | 'created_at' | 'updated_at' | 'org_id'> {
  return { ...contract };
}

// ─── Reports ────────────────────────────────────────────────

export interface ReportSection {
  title: string;
  content: string; // rich text / markdown
}

export interface SourceDocument {
  filename: string;
  storage_path: string;
  extracted_text: string;
}

// ─── Protocol-Driven Report Types ───────────────────────────

export interface ProtocolGroup {
  number: number;
  name: string;
  dose_level: string;
  route: string;
  animal_count: number;
  sex: string;
}

export interface ProtocolMeasurement {
  id: string;
  name: string;
  description: string;
  frequency: string;
  appendix_hint: string;
  report_section: string;
}

export interface ProtocolDesign {
  groups: ProtocolGroup[];
  species: string;
  duration: string;
}

export interface ProtocolData {
  raw_text: string;
  filename: string;
  storage_path: string;
  study_number: string;
  study_title: string;
  sponsor: string;
  test_article: string;
  control_article: string;
  design: ProtocolDesign;
  measurements: ProtocolMeasurement[];
  statistical_methods: string;
  additional_notes: string;
}

export interface DataMapping {
  measurement_id: string;
  measurement_name: string;
  appendix_label: string;
  documents: SourceDocument[];
}

export type GenerationStatus = Record<string, {
  status: 'pending' | 'generating' | 'generated' | 'edited';
  generated_at?: string;
  model_used?: string;
}>;

// ─── Report Records ─────────────────────────────────────────

export interface ReportRecord {
  id: string;
  org_id: string;
  slug: string | null;
  status: 'draft' | 'published' | 'archived';
  title: string;
  subtitle: string;
  client_name: string;
  client_id: string | null;
  author_name: string;
  date: string;
  version: string;
  sections: ReportSection[];
  source_documents: SourceDocument[];
  example_report_text: string;
  example_report_filename: string;
  notes: string;
  protocol_data: ProtocolData | null;
  data_mappings: DataMapping[];
  generation_status: GenerationStatus;
  created_at: string;
  updated_at: string;
}

export interface ReportData {
  title: string;
  subtitle: string;
  client_name: string;
  client_id: string | null;
  author_name: string;
  date: string;
  version: string;
  sections: ReportSection[];
  source_documents: SourceDocument[];
  example_report_text: string;
  example_report_filename: string;
  notes: string;
  protocol_data: ProtocolData | null;
  data_mappings: DataMapping[];
  generation_status: GenerationStatus;
}

export function recordToReport(record: ReportRecord): ReportData {
  return {
    title: record.title,
    subtitle: record.subtitle,
    client_name: record.client_name,
    client_id: record.client_id,
    author_name: record.author_name,
    date: record.date,
    version: record.version,
    sections: record.sections || [],
    source_documents: record.source_documents || [],
    example_report_text: record.example_report_text || '',
    example_report_filename: record.example_report_filename || '',
    notes: record.notes || '',
    protocol_data: record.protocol_data || null,
    data_mappings: record.data_mappings || [],
    generation_status: record.generation_status || {},
  };
}

// ─── Multi-Tenancy Types ─────────────────────────────────

export interface Organization {
  id: string;
  name: string;
  slug: string;
  branding: OrgBranding;
  custom_domain: string | null;
  plan: 'free' | 'starter' | 'professional' | 'enterprise';
  max_members: number;
  max_proposals: number;
  max_contracts: number;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  status: 'active' | 'suspended' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface OrgBranding {
  companyName?: string;
  companyShort?: string;
  portalName?: string;
  location?: string;
  locationFull?: string;
  tagline?: string;
  logoUrl?: string;
  logoInitial?: string;
  primaryColor?: string;     // hex, replaces --gold
  secondaryColor?: string;   // hex, replaces --navy
  accentColor?: string;
  contract?: {
    providerName?: string;
    governingState?: string;
    paymentMethods?: string;
    lateFeeTerms?: string;
    revisionRate?: string;
    revisionRounds?: number;
    prototypeReviewDays?: number;
    confidentialityYears?: number;
    terminationNoticeDays?: number;
  };
  proposal?: {
    coverFooter?: string;
    aboutParagraphs?: string[];
    aboutStats?: Array<{ number: string; label: string }>;
    nextSteps?: Array<{ title: string; text: string }>;
    nextStepsFooter?: string;
  };
  showWatermark?: boolean;
  meta?: {
    title?: string;
    description?: string;
    proposalSuffix?: string;
    contractSuffix?: string;
  };
}

export interface Profile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  active_org_id: string | null;
  created_at: string;
  updated_at: string;
}

export type OrgRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface OrgMember {
  id: string;
  org_id: string;
  profile_id: string;
  role: OrgRole;
  invited_by: string | null;
  invited_at: string;
  accepted_at: string | null;
  created_at: string;
  // Joined fields
  profile?: Profile;
}

export interface Subscription {
  id: string;
  org_id: string;
  stripe_subscription_id: string | null;
  plan: Organization['plan'];
  status: 'active' | 'past_due' | 'cancelled' | 'trialing';
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLogEntry {
  id: string;
  org_id: string;
  user_id: string | null;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

// ─── Plan Limits ─────────────────────────────────────────

// ── AI Content Assist ────────────────────────────────────────────────────────

export interface ProposalContextAnswers {
  projectName?: string;
  problemStatement?: string;
  deliverables?: string;
  timeline?: string;
  investmentRange?: string;
  technologies?: string;
}

export interface ProposalContextRecord {
  id: string;
  proposal_id: string;
  org_id: string;
  answers: ProposalContextAnswers;
  created_at: string;
  updated_at: string;
}

export const PLAN_LIMITS = {
  free:         { members: 1,  proposals: 5,   contracts: 5,   reports: 3,   storage_mb: 100 },
  starter:      { members: 3,  proposals: 25,  contracts: 25,  reports: 15,  storage_mb: 1000 },
  professional: { members: 10, proposals: 100, contracts: 100, reports: 50,  storage_mb: 5000 },
  enterprise:   { members: -1, proposals: -1,  contracts: -1,  reports: -1,  storage_mb: -1 },  // -1 = unlimited
} as const;
