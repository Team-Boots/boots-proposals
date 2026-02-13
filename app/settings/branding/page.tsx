'use client';

import { useEffect, useState } from 'react';
import { Save, Loader2, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { createBrowserClient } from '@supabase/ssr';
import type { OrgBranding } from '@/lib/types';

const EMPTY_BRANDING: OrgBranding = {
  companyName: '',
  companyShort: '',
  location: '',
  tagline: '',
  proposal: {
    aboutParagraphs: ['', ''],
    aboutStats: [
      { number: '', label: '' },
      { number: '', label: '' },
      { number: '', label: '' },
      { number: '', label: '' },
    ],
    nextStepsFooter: '',
  },
  contract: {
    providerName: '',
    governingState: '',
    revisionRounds: 2,
  },
};

export default function BrandingSettingsPage() {
  const [branding, setBranding] = useState<OrgBranding>(EMPTY_BRANDING);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchBranding();
  }, []);

  async function fetchBranding() {
    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      );

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('active_org_id')
        .eq('id', user.id)
        .single();

      if (!profile?.active_org_id) return;

      const { data: org } = await supabase
        .from('organizations')
        .select('branding')
        .eq('id', profile.active_org_id)
        .single();

      if (org?.branding) {
        // Deep merge with defaults to ensure all fields exist
        setBranding(mergeBranding(EMPTY_BRANDING, org.branding as OrgBranding));
      }
    } finally {
      setLoading(false);
    }
  }

  function mergeBranding(defaults: OrgBranding, saved: OrgBranding): OrgBranding {
    return {
      ...defaults,
      ...saved,
      proposal: {
        ...defaults.proposal,
        ...saved.proposal,
        aboutParagraphs: saved.proposal?.aboutParagraphs?.length
          ? saved.proposal.aboutParagraphs
          : defaults.proposal?.aboutParagraphs,
        aboutStats: saved.proposal?.aboutStats?.length === 4
          ? saved.proposal.aboutStats
          : defaults.proposal?.aboutStats,
      },
      contract: {
        ...defaults.contract,
        ...saved.contract,
      },
    };
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      // Strip empty strings to keep the JSONB clean
      const cleaned = cleanBranding(branding);

      const res = await fetch('/api/org', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ branding: cleaned }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Save failed' }));
        if (res.status === 401) {
          toast.error('Session expired. Please refresh and log in again.');
          return;
        }
        toast.error(body.error || 'Save failed');
        return;
      }
      toast.success('Branding updated');
    } finally {
      setSaving(false);
    }
  }

  function cleanBranding(b: OrgBranding): OrgBranding {
    const result: OrgBranding = {};
    if (b.companyName?.trim()) result.companyName = b.companyName.trim();
    if (b.companyShort?.trim()) result.companyShort = b.companyShort.trim();
    if (b.location?.trim()) result.location = b.location.trim();
    if (b.tagline?.trim()) result.tagline = b.tagline.trim();

    // Proposal branding
    const aboutParagraphs = b.proposal?.aboutParagraphs?.filter(p => p.trim());
    const aboutStats = b.proposal?.aboutStats?.filter(s => s.number.trim() || s.label.trim());
    const nextStepsFooter = b.proposal?.nextStepsFooter?.trim();

    if (aboutParagraphs?.length || aboutStats?.length || nextStepsFooter) {
      result.proposal = {};
      if (aboutParagraphs?.length) result.proposal.aboutParagraphs = aboutParagraphs;
      if (aboutStats?.length) result.proposal.aboutStats = aboutStats;
      if (nextStepsFooter) result.proposal.nextStepsFooter = nextStepsFooter;
    }

    // Contract branding
    const providerName = b.contract?.providerName?.trim();
    const governingState = b.contract?.governingState?.trim();
    const revisionRounds = b.contract?.revisionRounds;

    if (providerName || governingState || (revisionRounds && revisionRounds !== 2)) {
      result.contract = {};
      if (providerName) result.contract.providerName = providerName;
      if (governingState) result.contract.governingState = governingState;
      if (revisionRounds && revisionRounds !== 2) result.contract.revisionRounds = revisionRounds;
    }

    return result;
  }

  function handleReset() {
    setBranding(EMPTY_BRANDING);
  }

  const inputClass = 'w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30 transition-colors';
  const labelClass = 'block text-sm font-medium text-gray-900 mb-1.5';
  const sectionClass = 'bg-white border border-gray-100 shadow-sm rounded-xl p-6';
  const helperClass = 'text-xs text-gray-400 mt-1';

  if (loading) {
    return <div className="text-gray-500 text-center py-20">Loading...</div>;
  }

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {/* Company Identity */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-1">Company Identity</h2>
        <p className="text-gray-500 text-sm mb-5">Used in AI-generated proposals and contracts instead of defaults.</p>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Company Name</label>
              <input
                type="text"
                value={branding.companyName || ''}
                onChange={(e) => setBranding(b => ({ ...b, companyName: e.target.value }))}
                className={inputClass}
                placeholder="Boots On The Ground AI"
              />
              <p className={helperClass}>Appears in proposals, contracts, and about sections</p>
            </div>
            <div>
              <label className={labelClass}>Short Name</label>
              <input
                type="text"
                value={branding.companyShort || ''}
                onChange={(e) => setBranding(b => ({ ...b, companyShort: e.target.value }))}
                className={inputClass}
                placeholder="Boots AI"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Location</label>
              <input
                type="text"
                value={branding.location || ''}
                onChange={(e) => setBranding(b => ({ ...b, location: e.target.value }))}
                className={inputClass}
                placeholder="Aurora, Illinois"
              />
            </div>
            <div>
              <label className={labelClass}>Tagline</label>
              <input
                type="text"
                value={branding.tagline || ''}
                onChange={(e) => setBranding(b => ({ ...b, tagline: e.target.value }))}
                className={inputClass}
                placeholder="Practical AI for small business"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Proposal Defaults */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-1">Proposal Defaults</h2>
        <p className="text-gray-500 text-sm mb-5">Customize the About section and footer that appear in every AI-generated proposal.</p>

        <div className="space-y-4">
          <div>
            <label className={labelClass}>About Paragraphs</label>
            <p className={helperClass + ' mb-2'}>Two paragraphs describing your company for the About section</p>
            <textarea
              value={branding.proposal?.aboutParagraphs?.[0] || ''}
              onChange={(e) => setBranding(b => ({
                ...b,
                proposal: {
                  ...b.proposal,
                  aboutParagraphs: [e.target.value, b.proposal?.aboutParagraphs?.[1] || ''],
                },
              }))}
              className={inputClass + ' min-h-[80px] resize-y'}
              placeholder="Your company builds practical, production-ready solutions..."
              rows={3}
            />
            <textarea
              value={branding.proposal?.aboutParagraphs?.[1] || ''}
              onChange={(e) => setBranding(b => ({
                ...b,
                proposal: {
                  ...b.proposal,
                  aboutParagraphs: [b.proposal?.aboutParagraphs?.[0] || '', e.target.value],
                },
              }))}
              className={inputClass + ' min-h-[80px] resize-y mt-2'}
              placeholder="Your team specializes in..."
              rows={3}
            />
          </div>

          <div>
            <label className={labelClass}>About Stats</label>
            <p className={helperClass + ' mb-2'}>Four highlight stats shown in the About section</p>
            <div className="grid grid-cols-2 gap-3">
              {(branding.proposal?.aboutStats || EMPTY_BRANDING.proposal!.aboutStats!).map((stat, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    type="text"
                    value={stat.number}
                    onChange={(e) => {
                      const stats = [...(branding.proposal?.aboutStats || EMPTY_BRANDING.proposal!.aboutStats!)];
                      stats[i] = { ...stats[i], number: e.target.value };
                      setBranding(b => ({ ...b, proposal: { ...b.proposal, aboutStats: stats } }));
                    }}
                    className={inputClass + ' w-20'}
                    placeholder="AI"
                  />
                  <input
                    type="text"
                    value={stat.label}
                    onChange={(e) => {
                      const stats = [...(branding.proposal?.aboutStats || EMPTY_BRANDING.proposal!.aboutStats!)];
                      stats[i] = { ...stats[i], label: e.target.value };
                      setBranding(b => ({ ...b, proposal: { ...b.proposal, aboutStats: stats } }));
                    }}
                    className={inputClass + ' flex-1'}
                    placeholder="First Approach"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className={labelClass}>Proposal Footer</label>
            <input
              type="text"
              value={branding.proposal?.nextStepsFooter || ''}
              onChange={(e) => setBranding(b => ({
                ...b,
                proposal: { ...b.proposal, nextStepsFooter: e.target.value },
              }))}
              className={inputClass}
              placeholder="Your Company | City, State — This proposal is valid for 30 days."
            />
            <p className={helperClass}>HTML allowed (e.g. &lt;br/&gt; for line breaks)</p>
          </div>
        </div>
      </section>

      {/* Contract Defaults */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-1">Contract Defaults</h2>
        <p className="text-gray-500 text-sm mb-5">Customize AI-generated contract terms.</p>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Provider Name</label>
              <input
                type="text"
                value={branding.contract?.providerName || ''}
                onChange={(e) => setBranding(b => ({
                  ...b,
                  contract: { ...b.contract, providerName: e.target.value },
                }))}
                className={inputClass}
                placeholder="Boots On The Ground AI"
              />
              <p className={helperClass}>Legal entity name for contracts</p>
            </div>
            <div>
              <label className={labelClass}>Governing State</label>
              <input
                type="text"
                value={branding.contract?.governingState || ''}
                onChange={(e) => setBranding(b => ({
                  ...b,
                  contract: { ...b.contract, governingState: e.target.value },
                }))}
                className={inputClass}
                placeholder="Illinois"
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Revision Rounds</label>
            <input
              type="number"
              min={1}
              max={10}
              value={branding.contract?.revisionRounds || 2}
              onChange={(e) => setBranding(b => ({
                ...b,
                contract: { ...b.contract, revisionRounds: parseInt(e.target.value) || 2 },
              }))}
              className={inputClass + ' w-24'}
            />
            <p className={helperClass}>Default number of revision rounds included in contracts</p>
          </div>
        </div>
      </section>

      {/* Actions */}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Save Branding
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-2 px-4 py-2.5 text-gray-500 text-sm hover:text-gray-900 transition-colors"
        >
          <RotateCcw size={14} />
          Reset to Defaults
        </button>
      </div>
    </form>
  );
}
