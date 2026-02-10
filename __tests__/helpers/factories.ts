import type { ProposalData, ContractData, ClientRecord } from '@/lib/types';

let counter = 0;
function uniqueId() {
  return `test-${++counter}-${Date.now()}`;
}

/** Minimal valid proposal data with overrides. */
export function buildProposalInsert(orgId: string, overrides: Partial<ProposalData> & Record<string, unknown> = {}) {
  return {
    org_id: orgId,
    project_name: overrides.project_name ?? `Test Proposal ${uniqueId()}`,
    client_name: overrides.client_name ?? 'Test Client',
    subtitle: overrides.subtitle ?? 'Test Subtitle',
    prepared_for: overrides.prepared_for ?? 'Test Person',
    cover_footer_text: overrides.cover_footer_text ?? 'Test Footer',
    date: overrides.date ?? 'January 2026',
    version: overrides.version ?? '1.0',
    status: (overrides as Record<string, unknown>).status ?? 'draft',
    executive_summary: overrides.executive_summary ?? { overview_paragraphs: [], cards: [] },
    problem_section: overrides.problem_section ?? { title: 'Problem', paragraphs: [] },
    features: overrides.features ?? { intro: '', items: [] },
    architecture: overrides.architecture ?? { intro: '', rows: [], note: '' },
    tech_stack: overrides.tech_stack ?? [],
    timeline: overrides.timeline ?? [],
    pricing: overrides.pricing ?? { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
    about_section: overrides.about_section ?? { paragraphs: [], stats: [] },
    next_steps: overrides.next_steps ?? { steps: [], footer: '' },
  };
}

/** Minimal valid contract insert. */
export function buildContractInsert(orgId: string, overrides: Partial<ContractData> & Record<string, unknown> = {}) {
  return {
    org_id: orgId,
    title: overrides.title ?? `Test Contract ${uniqueId()}`,
    status: (overrides as Record<string, unknown>).status ?? 'draft',
    effective_date: overrides.effective_date ?? '2026-01-15',
    project_name: overrides.project_name ?? 'Test Project',
    client_name: overrides.client_name ?? 'Test Client',
    provider_name: overrides.provider_name ?? 'Boots AI',
    scope_description: overrides.scope_description ?? 'Build an AI chatbot',
    scope_deliverables: overrides.scope_deliverables ?? ['Chatbot', 'Dashboard'],
    payment_deposit: overrides.payment_deposit ?? '50%',
    payment_prototype: overrides.payment_prototype ?? '25%',
    payment_final: overrides.payment_final ?? '25%',
    payment_methods: overrides.payment_methods ?? 'Wire transfer',
    late_fee_terms: overrides.late_fee_terms ?? '1.5% per month',
    ip_option: overrides.ip_option ?? 'A',
    ip_details: overrides.ip_details ?? 'Full transfer on payment',
    revision_rounds: overrides.revision_rounds ?? 2,
    revision_rate: overrides.revision_rate ?? '$150/hour',
    timeline_days: overrides.timeline_days ?? '60',
    prototype_review_days: overrides.prototype_review_days ?? 5,
    maintenance_tier: overrides.maintenance_tier ?? 'basic',
    maintenance_rate: overrides.maintenance_rate ?? '$500/month',
    confidentiality_years: overrides.confidentiality_years ?? 2,
    termination_notice_days: overrides.termination_notice_days ?? 14,
    governing_state: overrides.governing_state ?? 'Illinois',
    total_value: overrides.total_value ?? '$10,000',
    notes: overrides.notes ?? '',
    signed_date: overrides.signed_date ?? null,
    client_id: overrides.client_id ?? null,
    proposal_id: overrides.proposal_id ?? null,
  };
}

/** Minimal valid client insert. */
export function buildClientInsert(orgId: string, overrides: Partial<ClientRecord> = {}) {
  return {
    org_id: orgId,
    name: overrides.name ?? `Test Client ${uniqueId()}`,
    location: overrides.location ?? 'Chicago, IL',
    email: overrides.email ?? `client-${uniqueId()}@example.com`,
    phone: overrides.phone ?? '555-0100',
    service_category: overrides.service_category ?? 'AI Chatbots & Assistants',
    notes: overrides.notes ?? 'Test client notes',
    status: overrides.status ?? 'active',
  };
}

/** Minimal valid service insert. */
export function buildServiceInsert(orgId: string, overrides: Record<string, unknown> = {}) {
  return {
    org_id: orgId,
    name: overrides.name ?? `Test Service ${uniqueId()}`,
    description: overrides.description ?? 'Test service description',
    color: overrides.color ?? '#3B82F6',
    sort_order: overrides.sort_order ?? 0,
    active: overrides.active ?? true,
  };
}

/** Minimal valid template insert. */
export function buildTemplateInsert(orgId: string, overrides: Record<string, unknown> = {}) {
  return {
    org_id: orgId,
    name: overrides.name ?? `Test Template ${uniqueId()}`,
    description: overrides.description ?? 'Test template description',
    type: overrides.type ?? 'proposal',
    data: overrides.data ?? { project_name: 'Template Proposal' },
  };
}

/** Minimal valid report insert. */
export function buildReportInsert(orgId: string, overrides: Record<string, unknown> = {}) {
  return {
    org_id: orgId,
    title: overrides.title ?? `Test Report ${uniqueId()}`,
    subtitle: overrides.subtitle ?? 'Test Subtitle',
    client_name: overrides.client_name ?? 'Test Client',
    author_name: overrides.author_name ?? 'Test Author',
    date: overrides.date ?? 'January 2026',
    version: overrides.version ?? '1.0',
    status: overrides.status ?? 'draft',
    sections: overrides.sections ?? [],
    source_documents: overrides.source_documents ?? [],
    example_report_text: overrides.example_report_text ?? '',
    example_report_filename: overrides.example_report_filename ?? '',
    notes: overrides.notes ?? '',
    protocol_data: overrides.protocol_data ?? null,
    data_mappings: overrides.data_mappings ?? [],
    generation_status: overrides.generation_status ?? {},
  };
}
