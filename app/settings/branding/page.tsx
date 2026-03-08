'use client';

import { useEffect, useState, useRef } from 'react';
import { Save, Loader2, RotateCcw, Upload, X, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import type { OrgBranding } from '@/lib/types';
import { getTierLimits } from '@/lib/tier-limits';
import Link from 'next/link';

const EMPTY_BRANDING: OrgBranding = {
  companyName: '',
  companyShort: '',
  location: '',
  tagline: '',
  primaryColor: '',
  secondaryColor: '',
  accentColor: '',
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

const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/;

function UpgradeBanner({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg mb-5">
      <Lock size={16} className="text-amber-600 shrink-0" />
      <p className="text-sm text-amber-800 flex-1">{message}</p>
      <Link
        href="/pricing"
        className="shrink-0 px-3 py-1.5 bg-[var(--gold)] text-[var(--navy)] text-xs font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
      >
        Upgrade
      </Link>
    </div>
  );
}

export default function BrandingSettingsPage() {
  const [branding, setBranding] = useState<OrgBranding>(EMPTY_BRANDING);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [plan, setPlan] = useState<string>('free');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const limits = getTierLimits(plan);
  const canCustomBrand = limits.custom_branding;
  const canRemoveWatermark = limits.watermark_removable;

  useEffect(() => {
    fetchBranding();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchBranding() {
    try {
      const res = await fetch('/api/org');
      if (!res.ok) return;
      const org = await res.json();
      setPlan(org.plan || 'free');
      if (org?.branding) {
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

    // Visual identity
    if (b.logoUrl) result.logoUrl = b.logoUrl;
    if (b.primaryColor && HEX_REGEX.test(b.primaryColor)) result.primaryColor = b.primaryColor;
    if (b.secondaryColor && HEX_REGEX.test(b.secondaryColor)) result.secondaryColor = b.secondaryColor;
    if (b.accentColor && HEX_REGEX.test(b.accentColor)) result.accentColor = b.accentColor;

    // Watermark
    if (b.showWatermark !== undefined) result.showWatermark = b.showWatermark;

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

  async function handleLogoUpload(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/org/logo', { method: 'POST', body: formData });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Upload failed' }));
        toast.error(body.error || 'Upload failed');
        return;
      }
      const { logoUrl } = await res.json();
      setBranding(b => ({ ...b, logoUrl }));
      toast.success('Logo uploaded');
    } finally {
      setUploading(false);
    }
  }

  async function handleLogoRemove() {
    const res = await fetch('/api/org/logo', { method: 'DELETE' });
    if (res.ok) {
      setBranding(b => ({ ...b, logoUrl: undefined }));
      toast.success('Logo removed');
    }
  }

  function handleReset() {
    setBranding(EMPTY_BRANDING);
  }

  const inputClass = 'w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30 transition-colors';
  const disabledInputClass = inputClass + ' opacity-50 cursor-not-allowed';
  const labelClass = 'block text-sm font-medium text-gray-900 mb-1.5';
  const sectionClass = 'bg-white border border-gray-100 shadow-sm rounded-xl p-6';
  const helperClass = 'text-xs text-gray-400 mt-1';

  if (loading) {
    return <div className="text-gray-500 text-center py-20">Loading...</div>;
  }

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {/* Company Identity — always editable (populates AI prompts) */}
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

      {/* Visual Identity — plan-gated */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-1">Visual Identity</h2>
        <p className="text-gray-500 text-sm mb-5">Customize how your proposals and contracts look to clients.</p>

        {!canCustomBrand && (
          <UpgradeBanner message="Upgrade to Starter to customize your proposal branding with your logo, colors, and style." />
        )}

        <div className={!canCustomBrand ? 'opacity-50 pointer-events-none' : ''}>
          {/* Logo Upload */}
          <div className="mb-6">
            <label className={labelClass}>Logo</label>
            <div className="flex items-center gap-4">
              {branding.logoUrl ? (
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={branding.logoUrl}
                    alt="Logo"
                    className="border border-gray-200 rounded-lg bg-white p-2"
                    style={{ maxHeight: '80px', objectFit: 'contain' }}
                  />
                  <button
                    type="button"
                    onClick={handleLogoRemove}
                    className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600"
                  >
                    <X size={12} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="flex items-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg text-sm text-gray-500 hover:border-[var(--gold)] hover:text-gray-700 transition-colors"
                >
                  {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                  {uploading ? 'Uploading...' : 'Upload logo (PNG or JPG, max 2MB)'}
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleLogoUpload(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Color Pickers */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div>
              <label className={labelClass}>Primary Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={branding.primaryColor || '#F7B844'}
                  onChange={(e) => setBranding(b => ({ ...b, primaryColor: e.target.value }))}
                  className="w-10 h-10 rounded border border-gray-200 cursor-pointer"
                />
                <input
                  type="text"
                  value={branding.primaryColor || ''}
                  onChange={(e) => setBranding(b => ({ ...b, primaryColor: e.target.value }))}
                  onBlur={(e) => {
                    const val = e.target.value;
                    if (val && !HEX_REGEX.test(val)) {
                      toast.error('Invalid hex color (e.g. #F7B844)');
                    }
                  }}
                  className={inputClass}
                  placeholder="#F7B844"
                />
              </div>
              <p className={helperClass}>Replaces gold accent</p>
            </div>
            <div>
              <label className={labelClass}>Secondary Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={branding.secondaryColor || '#152134'}
                  onChange={(e) => setBranding(b => ({ ...b, secondaryColor: e.target.value }))}
                  className="w-10 h-10 rounded border border-gray-200 cursor-pointer"
                />
                <input
                  type="text"
                  value={branding.secondaryColor || ''}
                  onChange={(e) => setBranding(b => ({ ...b, secondaryColor: e.target.value }))}
                  onBlur={(e) => {
                    const val = e.target.value;
                    if (val && !HEX_REGEX.test(val)) {
                      toast.error('Invalid hex color (e.g. #152134)');
                    }
                  }}
                  className={inputClass}
                  placeholder="#152134"
                />
              </div>
              <p className={helperClass}>Replaces navy</p>
            </div>
            <div>
              <label className={labelClass}>Accent Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={branding.accentColor || '#FFFFFF'}
                  onChange={(e) => setBranding(b => ({ ...b, accentColor: e.target.value }))}
                  className="w-10 h-10 rounded border border-gray-200 cursor-pointer"
                />
                <input
                  type="text"
                  value={branding.accentColor || ''}
                  onChange={(e) => setBranding(b => ({ ...b, accentColor: e.target.value }))}
                  onBlur={(e) => {
                    const val = e.target.value;
                    if (val && !HEX_REGEX.test(val)) {
                      toast.error('Invalid hex color');
                    }
                  }}
                  className={inputClass}
                  placeholder="#FFFFFF (optional)"
                />
              </div>
              <p className={helperClass}>Optional</p>
            </div>
          </div>

          {/* Watermark Toggle */}
          <div className="border-t border-gray-100 pt-4">
            <div className="flex items-center justify-between">
              <div>
                <label className={labelClass}>Show &ldquo;Powered by Boots AI&rdquo; watermark</label>
                <p className={helperClass}>Displayed at the bottom of proposals and contracts</p>
              </div>
              {canRemoveWatermark ? (
                <button
                  type="button"
                  onClick={() => setBranding(b => ({ ...b, showWatermark: b.showWatermark === false ? true : false }))}
                  className={`relative w-11 h-6 rounded-full transition-colors ${branding.showWatermark === false ? 'bg-gray-300' : 'bg-emerald-500'}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${branding.showWatermark === false ? '' : 'translate-x-5'}`} />
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">Always on</span>
                  {plan === 'starter' && (
                    <Link href="/pricing" className="text-xs text-[var(--gold)] hover:underline">
                      Upgrade to remove
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Proposal Defaults — plan-gated */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-1">Proposal Defaults</h2>
        <p className="text-gray-500 text-sm mb-5">Customize the About section and footer that appear in every AI-generated proposal.</p>

        {!canCustomBrand && (
          <UpgradeBanner message="Upgrade to Starter to customize proposal content defaults." />
        )}

        <div className={!canCustomBrand ? 'opacity-50 pointer-events-none' : ''}>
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
                className={canCustomBrand ? inputClass + ' min-h-[80px] resize-y' : disabledInputClass + ' min-h-[80px] resize-y'}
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
                className={(canCustomBrand ? inputClass : disabledInputClass) + ' min-h-[80px] resize-y mt-2'}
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
                      className={(canCustomBrand ? inputClass : disabledInputClass) + ' w-20'}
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
                      className={(canCustomBrand ? inputClass : disabledInputClass) + ' flex-1'}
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
                className={canCustomBrand ? inputClass : disabledInputClass}
                placeholder="Your Company | City, State — This proposal is valid for 30 days."
              />
              <p className={helperClass}>HTML allowed (e.g. &lt;br/&gt; for line breaks)</p>
            </div>
          </div>
        </div>
      </section>

      {/* Contract Defaults — plan-gated */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-1">Contract Defaults</h2>
        <p className="text-gray-500 text-sm mb-5">Customize AI-generated contract terms.</p>

        {!canCustomBrand && (
          <UpgradeBanner message="Upgrade to Starter to customize contract defaults." />
        )}

        <div className={!canCustomBrand ? 'opacity-50 pointer-events-none' : ''}>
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
                  className={canCustomBrand ? inputClass : disabledInputClass}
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
                  className={canCustomBrand ? inputClass : disabledInputClass}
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
                className={(canCustomBrand ? inputClass : disabledInputClass) + ' w-24'}
              />
              <p className={helperClass}>Default number of revision rounds included in contracts</p>
            </div>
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
