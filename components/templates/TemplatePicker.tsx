'use client';

import { useState, useEffect } from 'react';
import { LayoutTemplate, Check, ChevronDown, ChevronUp } from 'lucide-react';

interface TemplateOption {
  id: string;
  name: string;
  description: string;
  type: string;
  industry: string;
  sections_config: Array<{ key: string; label: string; required: boolean }>;
  is_system: boolean;
  badge: string;
}

interface TemplateFetchResponse {
  system: TemplateOption[];
  org: TemplateOption[];
}

interface TemplatePickerProps {
  /** Filter templates to this doc type (e.g., 'proposal', 'contract') */
  docType: 'proposal' | 'contract' | 'sow' | 'executive_summary';
  /** Called when selection changes — null means deselected */
  onSelect: (template: TemplateOption | null) => void;
}

const SESSION_KEY_ID = 'boots_proposal_template_id';
const SESSION_KEY_CONFIG = 'boots_proposal_template_config';

export default function TemplatePicker({ docType, onSelect }: TemplatePickerProps) {
  const [templates, setTemplates] = useState<TemplateOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTemplates() {
      try {
        const res = await fetch(`/api/templates?type=${docType}`);
        if (!res.ok) return;
        const data: TemplateFetchResponse = await res.json();
        const all = [...(data.org || []), ...(data.system || [])];
        setTemplates(all);
        // Auto-expand if user has org templates
        if (data.org && data.org.length > 0) {
          setExpanded(true);
        }
      } catch {
        // Non-critical — picker just won't show templates
      } finally {
        setLoading(false);
      }
    }
    fetchTemplates();
  }, [docType]);

  function handleSelect(template: TemplateOption) {
    if (selectedId === template.id) {
      // Deselect
      setSelectedId(null);
      sessionStorage.removeItem(SESSION_KEY_ID);
      sessionStorage.removeItem(SESSION_KEY_CONFIG);
      onSelect(null);
    } else {
      setSelectedId(template.id);
      sessionStorage.setItem(SESSION_KEY_ID, template.id);
      sessionStorage.setItem(SESSION_KEY_CONFIG, JSON.stringify(template.sections_config));
      onSelect(template);
    }
  }

  if (loading || templates.length === 0) return null;

  return (
    <div className="mb-6">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors mb-3"
      >
        <LayoutTemplate size={16} className="text-amber-500" />
        Use a template
        {selectedId && (
          <span className="text-xs font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
            1 selected
          </span>
        )}
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {expanded && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
          {templates.map((t) => {
            const isSelected = selectedId === t.id;
            const sectionCount = t.sections_config?.length ?? 0;
            return (
              <button
                key={t.id}
                onClick={() => handleSelect(t)}
                className={`relative text-left px-4 py-3 rounded-xl border transition-all text-sm ${
                  isSelected
                    ? 'border-amber-400 bg-amber-50 shadow-sm'
                    : 'border-gray-100 bg-white hover:border-gray-200 hover:shadow-sm'
                }`}
              >
                {isSelected && (
                  <div className="absolute top-2 right-2">
                    <Check size={14} className="text-amber-600" />
                  </div>
                )}
                <div className="font-semibold text-gray-900 text-xs mb-0.5 pr-5">{t.name}</div>
                <div className="text-gray-500 text-[11px] leading-relaxed line-clamp-2">
                  {sectionCount} sections{t.industry ? ` · ${t.industry}` : ''}
                  {t.is_system && ' · System'}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
