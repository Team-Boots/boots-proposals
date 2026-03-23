'use client';

import { FileText, Briefcase, Shield, Building2, Landmark, Eye, Trash2, Sparkles } from 'lucide-react';

export interface TemplateSummary {
  id: string;
  name: string;
  description: string;
  type: 'proposal' | 'contract' | 'sow' | 'executive_summary';
  industry: string;
  project_type: string;
  sections_config: Array<{ key: string; label: string; required: boolean }>;
  is_system: boolean;
  is_featured: boolean;
  badge: string;
  usage_count: number;
  created_at: string;
}

const TYPE_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  proposal: { bg: 'bg-purple-50', text: 'text-purple-700', label: 'Proposal' },
  contract: { bg: 'bg-blue-50', text: 'text-blue-700', label: 'Contract' },
  sow: { bg: 'bg-emerald-50', text: 'text-emerald-700', label: 'SOW' },
  executive_summary: { bg: 'bg-amber-50', text: 'text-amber-700', label: 'Exec Summary' },
};

const INDUSTRY_ICONS: Record<string, typeof FileText> = {
  'Cybersecurity / IT': Shield,
  'Professional Services': Briefcase,
  'AEC': Building2,
  'Government / Federal': Landmark,
};

interface Props {
  template: TemplateSummary;
  onPreview?: (template: TemplateSummary) => void;
  onUse?: (template: TemplateSummary) => void;
  onDelete?: (template: TemplateSummary) => void;
  showActions?: boolean;
}

export default function TemplateCard({ template, onPreview, onUse, onDelete, showActions = true }: Props) {
  const typeStyle = TYPE_STYLES[template.type] || TYPE_STYLES.proposal;
  const IndustryIcon = INDUSTRY_ICONS[template.industry] || FileText;
  const sectionCount = template.sections_config?.length || 0;

  return (
    <div className="bg-white border border-gray-100 shadow-sm rounded-xl p-6 hover:shadow-md hover:border-gray-200 transition-all">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${typeStyle.bg} ${typeStyle.text}`}>
            {typeStyle.label}
          </span>
          {template.badge && (
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--gold)]/10 text-[var(--gold-dark)]">
              {template.badge}
            </span>
          )}
        </div>
        {template.is_system && (
          <span className="text-[10px] text-gray-400 font-medium">System</span>
        )}
      </div>

      {/* Title & Description */}
      <div className="flex items-center gap-2 mb-1">
        <IndustryIcon size={16} className="text-gray-400 flex-shrink-0" />
        <h3 className="text-gray-900 font-bold text-base truncate">{template.name}</h3>
      </div>
      <p className="text-gray-500 text-sm line-clamp-2 mb-3">{template.description}</p>

      {/* Meta */}
      <div className="flex items-center gap-3 text-xs text-gray-400 mb-4">
        <span>{sectionCount} sections</span>
        {template.usage_count > 0 && <span>{template.usage_count} uses</span>}
        {template.industry && <span>{template.industry}</span>}
      </div>

      {/* Actions */}
      {showActions && (
        <div className="flex items-center gap-1.5 pt-3 border-t border-gray-100">
          {onPreview && (
            <button
              onClick={() => onPreview(template)}
              className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
            >
              <Eye size={11} /> Preview
            </button>
          )}
          {onUse && (
            <button
              onClick={() => onUse(template)}
              className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-[var(--navy)] bg-[var(--gold)] hover:bg-[var(--gold-dark)] rounded-md transition-colors"
            >
              <Sparkles size={11} /> Use Template
            </button>
          )}
          {onDelete && !template.is_system && (
            <button
              onClick={() => onDelete(template)}
              className="flex items-center px-2 py-1.5 text-[11px] text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors ml-auto"
            >
              <Trash2 size={11} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
