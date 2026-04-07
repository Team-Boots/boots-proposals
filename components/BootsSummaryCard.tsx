'use client';

import { Pencil } from 'lucide-react';

const PROJECT_TYPE_LABELS: Record<string, string> = {
  web_app: 'Web Application',
  mobile_app: 'Mobile App',
  ai_automation: 'AI & Automation',
  marketing: 'Marketing Campaign',
  consulting: 'Consulting',
  design: 'Design Project',
  other: 'Other',
};

const BUDGET_LABELS: Record<string, string> = {
  under_5k: 'Under $5K',
  '5k_15k': '$5K - $15K',
  '15k_50k': '$15K - $50K',
  over_50k: '$50K+',
};

const TIMELINE_LABELS: Record<string, string> = {
  under_1_month: 'Under 1 month',
  '1_3_months': '1 - 3 months',
  '3_6_months': '3 - 6 months',
  over_6_months: '6+ months',
};

export interface ExtractedData {
  clientName?: string | null;
  industry?: string | null;
  projectType?: string | null;
  services?: string[] | null;
  budget?: string | null;
  timeline?: string | null;
  description?: string | null;
  providerName?: string | null;
  projectName?: string | null;
  scopeDescription?: string | null;
  deliverables?: string[] | null;
  paymentTerms?: string | null;
}

const INDUSTRY_LABELS: Record<string, string> = {
  technology: 'Technology', healthcare: 'Healthcare', marketing: 'Marketing',
  construction: 'Construction', education: 'Education', retail: 'Retail / E-com',
  legal: 'Legal', finance: 'Finance', food_bev: 'Food & Bev',
  real_estate: 'Real Estate', creative: 'Creative', other: 'Other',
};

interface Props {
  extracted: ExtractedData;
  documentType: 'proposal' | 'contract';
  onEdit?: () => void;
}

export default function BootsSummaryCard({ extracted, documentType, onEdit }: Props) {
  const hasData = Object.values(extracted).some((v) =>
    v !== null && v !== undefined && (typeof v !== 'string' || v.length > 0) && (!Array.isArray(v) || v.length > 0)
  );
  if (!hasData) return null;

  const fields: { label: string; value: string }[] = [];

  if (extracted.clientName) fields.push({ label: 'Client', value: extracted.clientName });

  if (documentType === 'proposal') {
    if (extracted.industry) fields.push({ label: 'Industry', value: INDUSTRY_LABELS[extracted.industry] || extracted.industry });
    if (extracted.projectType) fields.push({ label: 'Type', value: PROJECT_TYPE_LABELS[extracted.projectType] || extracted.projectType });
    if (extracted.budget) fields.push({ label: 'Budget', value: BUDGET_LABELS[extracted.budget] || extracted.budget });
    if (extracted.timeline) fields.push({ label: 'Timeline', value: TIMELINE_LABELS[extracted.timeline] || extracted.timeline });
    if (extracted.services?.length) fields.push({ label: 'Services', value: extracted.services.join(', ') });
  } else {
    if (extracted.projectName) fields.push({ label: 'Project', value: extracted.projectName });
    if (extracted.paymentTerms) fields.push({ label: 'Payment', value: extracted.paymentTerms });
    if (extracted.timeline) fields.push({ label: 'Timeline', value: extracted.timeline });
    if (extracted.deliverables?.length) fields.push({ label: 'Deliverables', value: extracted.deliverables.join(', ') });
  }

  if (extracted.description) {
    const desc = extracted.description.length > 80 ? extracted.description.slice(0, 80) + '...' : extracted.description;
    fields.push({ label: 'Scope', value: desc });
  }

  return (
    <div className="bg-[var(--navy)]/5 border border-[var(--gold)]/20 rounded-xl p-4 mb-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold text-[var(--navy)]">
          Building Your {documentType === 'proposal' ? 'Proposal' : 'Contract'}
        </span>
        {onEdit && (
          <button onClick={onEdit} className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1">
            <Pencil size={12} /> Edit
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
        {fields.map((f) => (
          <div key={f.label} className="text-sm">
            <span className="text-gray-500">{f.label}:</span>{' '}
            <span className="text-gray-900 font-medium">{f.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
