'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, HelpCircle, Sparkles, X } from 'lucide-react';
import toast from 'react-hot-toast';
import PortalHeader from '@/components/PortalHeader';
import BootsChatPanel from '@/components/BootsChatPanel';
import { createBrowserClient } from '@/lib/supabase';
import { clearSkillSummary, readSkillSummary } from '@/lib/skills/launch-handler';

interface ActiveSkill {
  id: string;
  name: string;
  emoji: string | null;
}

export default function NewTemplatePage() {
  const [activeTab, setActiveTab] = useState<'guide' | 'chat'>('guide');
  const [userName, setUserName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeSkill, setActiveSkill] = useState<ActiveSkill | null>(null);
  const router = useRouter();

  useEffect(() => {
    const summary = readSkillSummary();
    if (summary && summary.target === 'template') {
      setActiveSkill({ id: summary.id, name: summary.name, emoji: summary.emoji });
      setActiveTab('chat');
    }
  }, []);

  useEffect(() => {
    async function loadUser() {
      const supabase = createBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const name = user.user_metadata?.full_name || user.email?.split('@')[0] || '';
        setUserName(name.split(' ')[0]);
      } else {
        setUserName('');
      }
    }
    loadUser();
  }, []);

  async function handleTemplateSave(templateData: Record<string, unknown>) {
    if (saving) return;
    setSaving(true);

    try {
      const sections = templateData.sections as Array<{ key: string; label: string; required: boolean }> | null;
      if (!sections || sections.length === 0) {
        toast.error('Template needs at least one section');
        setSaving(false);
        return;
      }

      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: templateData.templateName || 'Untitled Template',
          description: `Custom ${templateData.templateType || 'proposal'} template for ${templateData.industry || 'general'} — ${templateData.targetClient || 'all clients'}`,
          type: templateData.templateType || 'proposal',
          industry: templateData.industry || '',
          project_type: templateData.projectType || '',
          sections_config: sections,
        }),
      });

      if (res.ok) {
        toast.success('Template saved to your library!');
        router.push('/templates');
      } else {
        const err = await res.json().catch(() => ({ error: 'Failed to save' }));
        toast.error(err.error || 'Failed to save template');
      }
    } catch {
      toast.error('Failed to save template');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="templates" />

      <main className="max-w-4xl mx-auto px-8 py-8">
        {/* Back */}
        <button
          onClick={() => router.push('/templates')}
          className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900 mb-6 transition-colors"
        >
          <ArrowLeft size={14} /> Back to Templates
        </button>

        {activeSkill && (
          <div
            data-testid="active-skill-chip"
            className="mb-4 flex items-center gap-2 px-3 py-2 bg-[var(--gold)]/10 border border-[var(--gold)]/30 rounded-lg text-xs"
          >
            <Sparkles size={12} className="text-[var(--gold-dark)]" />
            <span className="font-semibold text-[var(--navy)]">Working on:</span>
            {activeSkill.emoji && <span>{activeSkill.emoji}</span>}
            <span className="text-[var(--navy)]">{activeSkill.name}</span>
            <button
              type="button"
              onClick={() => {
                clearSkillSummary();
                setActiveSkill(null);
              }}
              aria-label="Clear active skill"
              className="ml-auto text-gray-400 hover:text-gray-700"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {/* Tab Toggle */}
        <div className="flex items-center justify-center gap-2 mb-6">
          <button
            onClick={() => setActiveTab('guide')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              activeTab === 'guide'
                ? 'bg-[var(--navy)] text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <HelpCircle size={14} /> Guide
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-colors ${
              activeTab === 'chat'
                ? 'bg-[var(--gold)] text-[var(--navy)] shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Sparkles size={14} /> Boots AI
          </button>
        </div>

        {/* Content */}
        {activeTab === 'guide' ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 max-w-2xl mx-auto">
            <h2 className="text-xl font-bold text-gray-900 mb-4">How Templates Work</h2>

            <div className="space-y-6">
              <div>
                <h3 className="font-bold text-gray-900 mb-1">What is a template?</h3>
                <p className="text-sm text-gray-600">
                  A template defines the sections, structure, and tone of your proposals, contracts, SOWs, or executive summaries. Instead of starting from scratch every time, you create a template once and reuse it across deals.
                </p>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 mb-1">How do sections work?</h3>
                <p className="text-sm text-gray-600">
                  Each template has an ordered list of sections (e.g., Executive Summary, Problem Statement, Pricing). When you create a proposal from a template, AI fills these sections with content tailored to your client. You can mark sections as required or optional.
                </p>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 mb-1">Template types</h3>
                <ul className="text-sm text-gray-600 space-y-1.5 ml-4">
                  <li className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">Proposal</span>
                    Full proposals with summary, problem, solution, pricing
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">Contract</span>
                    Legal agreements with terms, payment, IP, signatures
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">SOW</span>
                    Statements of work with scope, deliverables, milestones
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">Exec Summary</span>
                    C-suite one-pagers for quick decision-making
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 mb-1">Industry tips</h3>
                <p className="text-sm text-gray-600">
                  Different industries expect different sections. A cybersecurity firm needs Compliance Framework and Assessment Methodology sections. A construction company needs Safety Plan and Cost Estimate. Boots AI knows this and will recommend the right sections for your industry.
                </p>
              </div>

              <div className="pt-4 border-t border-gray-100">
                <button
                  onClick={() => setActiveTab('chat')}
                  className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
                >
                  Got it — let&apos;s build a template
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden max-w-2xl mx-auto" style={{ height: 'calc(100vh - 240px)', minHeight: '500px' }}>
            {userName === null ? (
              <div className="flex items-center justify-center h-full">
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-gray-300 animate-bounce [animation-delay:0ms]" />
                  <div className="w-2 h-2 rounded-full bg-gray-300 animate-bounce [animation-delay:150ms]" />
                  <div className="w-2 h-2 rounded-full bg-gray-300 animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            ) : (
              <BootsChatPanel
                mode="template"
                inline={true}
                userName={userName}
                onTemplateSave={handleTemplateSave}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
