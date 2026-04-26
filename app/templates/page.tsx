'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { LayoutTemplate, Search, Plus, Eye, Sparkles, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PortalHeader from '@/components/PortalHeader';
import TemplateCard, { type TemplateSummary } from '@/components/templates/TemplateCard';
import { ViewToggle } from '@/components/ViewToggle';

const TYPE_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  proposal: { bg: 'bg-purple-50', text: 'text-purple-700', label: 'Proposal' },
  contract: { bg: 'bg-blue-50', text: 'text-blue-700', label: 'Contract' },
  sow: { bg: 'bg-emerald-50', text: 'text-emerald-700', label: 'SOW' },
  executive_summary: { bg: 'bg-amber-50', text: 'text-amber-700', label: 'Exec Summary' },
};

export default function TemplatesPage() {
  const [orgTemplates, setOrgTemplates] = useState<TemplateSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [previewTemplate, setPreviewTemplate] = useState<TemplateSummary | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const router = useRouter();

  useEffect(() => {
    const stored = localStorage.getItem('view_templates') as 'grid' | 'list' | null;
    if (stored) setViewMode(stored);
  }, []);

  function handleViewChange(mode: 'grid' | 'list') {
    setViewMode(mode);
    localStorage.setItem('view_templates', mode);
  }

  const fetchTemplates = useCallback(async () => {
    try {
      const res = await fetch('/api/templates');
      if (res.ok) {
        const data = await res.json();
        const org: TemplateSummary[] = data.org || [];
        setOrgTemplates(org);
        if (org.length === 0) {
          router.replace('/templates/new');
          return;
        }
      }
    } catch {
      toast.error('Failed to load templates');
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  async function handleDelete(template: TemplateSummary) {
    if (!confirm(`Delete "${template.name}"?`)) return;
    const res = await fetch(`/api/templates/${template.id}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('Template deleted');
      fetchTemplates();
    } else {
      toast.error('Failed to delete template');
    }
  }

  function handleUse(template: TemplateSummary) {
    // Store template context for proposal/contract creation
    sessionStorage.setItem('boots_proposal_template_id', template.id);
    sessionStorage.setItem('boots_proposal_template_config', JSON.stringify(template.sections_config));

    // Route directly to the blank editor so ProposalEditor mounts and consumes
    // the sessionStorage. Going via /proposals/new would land on the selector
    // page which never mounts the editor.
    if (template.type === 'contract') {
      router.push('/contracts/new');
    } else {
      router.push('/new');
    }
  }

  const allTemplates = useMemo(() => {
    return orgTemplates.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.industry.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orgTemplates, search, typeFilter]);

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="templates" />

      <main className="max-w-6xl mx-auto px-8 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Templates</h1>
            <p className="text-sm text-gray-500 mt-1">Build and manage your proposal and contract templates</p>
          </div>
          <button
            onClick={() => router.push('/templates/new')}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] rounded-xl text-sm font-bold hover:bg-[var(--gold-dark)] transition-colors"
          >
            <Plus size={16} /> Build Template
          </button>
        </div>

        {/* Search & Filter */}
        {orgTemplates.length > 0 && (
          <div className="flex items-center gap-3 mb-6">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search templates..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-gray-900 text-sm focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
            >
              <option value="all">All Types</option>
              <option value="proposal">Proposals</option>
              <option value="contract">Contracts</option>
              <option value="sow">SOW</option>
              <option value="executive_summary">Exec Summary</option>
            </select>
            <span className="text-xs text-gray-500">{allTemplates.length} templates</span>
            <ViewToggle viewMode={viewMode} onChange={handleViewChange} />
          </div>
        )}

        {loading ? (
          <div className="text-gray-500 text-center py-20">Loading...</div>
        ) : allTemplates.length === 0 && !search && typeFilter === 'all' ? (
          <div className="text-center py-20">
            <LayoutTemplate size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-900 mb-2">No templates yet</p>
            <p className="text-gray-500 text-sm mb-4">Chat with Boots AI to build your first custom template</p>
            <button
              onClick={() => router.push('/templates/new')}
              className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            >
              Build Your First Template
            </button>
          </div>
        ) : allTemplates.length === 0 ? (
          <div className="text-center py-20">
            <Search size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-900">No templates match your search</p>
          </div>
        ) : viewMode === 'grid' ? (
          <div>
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Your Templates</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {allTemplates.map((t) => (
                <TemplateCard
                  key={t.id}
                  template={t}
                  onPreview={setPreviewTemplate}
                  onUse={handleUse}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </div>
        ) : (
          <div>
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Your Templates</h2>
            <div className="flex flex-col gap-2">
              {allTemplates.map((t) => {
                const typeStyle = TYPE_STYLES[t.type] || TYPE_STYLES.proposal;
                const sectionCount = t.sections_config?.length || 0;
                return (
                  <div
                    key={t.id}
                    className="bg-white border border-gray-100 shadow-sm rounded-xl px-5 py-4 flex items-center gap-4 hover:shadow-md hover:border-gray-200 transition-all"
                  >
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full flex-shrink-0 ${typeStyle.bg} ${typeStyle.text}`}>
                      {typeStyle.label}
                    </span>
                    <span className="font-semibold text-gray-900 flex-1 min-w-0 truncate">{t.name}</span>
                    {t.industry && (
                      <span className="text-sm text-gray-500 flex-shrink-0 hidden md:block">{t.industry}</span>
                    )}
                    <span className="text-xs text-gray-400 flex-shrink-0">{sectionCount} sections</span>
                    {t.usage_count > 0 && (
                      <span className="text-xs text-gray-400 flex-shrink-0">{t.usage_count} uses</span>
                    )}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => setPreviewTemplate(t)}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                        aria-label="Preview template"
                      >
                        <Eye size={11} /> Preview
                      </button>
                      <button
                        onClick={() => handleUse(t)}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-[var(--navy)] bg-[var(--gold)] hover:bg-[var(--gold-dark)] rounded-md transition-colors"
                        aria-label="Use template"
                      >
                        <Sparkles size={11} /> Use
                      </button>
                      {!t.is_system && (
                        <button
                          onClick={() => handleDelete(t)}
                          className="flex items-center px-2 py-1.5 text-[11px] text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
                          aria-label="Delete template"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Preview Modal */}
        {previewTemplate && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setPreviewTemplate(null)}>
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-gray-900">{previewTemplate.name}</h2>
                <button onClick={() => setPreviewTemplate(null)} className="text-gray-400 hover:text-gray-600 text-sm">Close</button>
              </div>
              <p className="text-gray-500 text-sm mb-4">{previewTemplate.description}</p>

              <div className="mb-4">
                <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-2">Sections</h3>
                <div className="space-y-2">
                  {previewTemplate.sections_config?.map((s, i) => (
                    <div key={i} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg">
                      <span className="text-sm text-gray-900">{s.label}</span>
                      {s.required && <span className="text-[10px] text-red-500 font-medium">Required</span>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-gray-100">
                <button
                  onClick={() => {
                    setPreviewTemplate(null);
                    handleUse(previewTemplate);
                  }}
                  className="flex-1 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
                >
                  Use This Template
                </button>
                <button
                  onClick={() => setPreviewTemplate(null)}
                  className="px-4 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
