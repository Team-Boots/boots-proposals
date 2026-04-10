'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import BootsChatPanel, { type BusinessProfile } from '@/components/BootsChatPanel';
import BootsLogo, { BootsAvatarMark } from '@/components/BootsLogo';
import { createBrowserClient } from '@/lib/supabase';
import { Loader2, LogOut, Brain, FileText, Settings, ArrowRight, CheckCircle2 } from 'lucide-react';

// Derive US state from city/state string (e.g. "Chicago, IL" -> "Illinois")
const STATE_MAP: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri',
  MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

function parseGoverningState(location: string): string {
  // Try to extract state abbreviation from "City, ST" format
  const match = location.match(/,\s*([A-Z]{2})\s*$/);
  if (match && STATE_MAP[match[1]]) {
    return STATE_MAP[match[1]];
  }
  // Try to find a full state name in the location string
  for (const fullName of Object.values(STATE_MAP)) {
    if (location.toLowerCase().includes(fullName.toLowerCase())) {
      return fullName;
    }
  }
  return '';
}

function parseLocationFull(location: string): string {
  // Convert "Chicago, IL" to "Chicago, Illinois"
  const match = location.match(/^(.+),\s*([A-Z]{2})\s*$/);
  if (match && STATE_MAP[match[2]]) {
    return `${match[1].trim()}, ${STATE_MAP[match[2]]}`;
  }
  return location;
}

function buildBrandingFromProfile(profile: BusinessProfile): Record<string, unknown> {
  const location = profile.location || '';
  const governingState = parseGoverningState(location);
  const locationFull = parseLocationFull(location);

  // Generate about paragraphs from profile data
  const serviceList = profile.services.length > 0
    ? `We specialize in ${profile.services.join(', ')}.`
    : '';

  const aboutIntro = location
    ? `${profile.companyName} is a ${profile.industry} company based in ${locationFull}. ${profile.differentiator}`
    : `${profile.companyName} is a ${profile.industry} company. ${profile.differentiator}`;

  const aboutParagraphs = [
    aboutIntro,
    serviceList,
  ].filter(Boolean);

  // Generate stats from available data
  const aboutStats = [
    { number: profile.services.length.toString(), label: 'Core Services' },
    { number: '100%', label: 'Custom Work' },
  ];
  if (location) {
    const stateAbbr = location.match(/,\s*([A-Z]{2})\s*$/)?.[1];
    if (stateAbbr) {
      aboutStats.unshift({ number: stateAbbr, label: `${location.split(',')[0].trim()} Based` });
    }
  }

  const nextSteps = [
    { title: 'Review & Approve This Proposal', text: 'Review the scope, timeline, and pricing.' },
    { title: 'Sign Services Agreement', text: 'Execute the services agreement with payment terms.' },
    { title: 'Submit Deposit', text: 'Deposit triggers project kickoff.' },
    { title: 'Kickoff', text: 'Development begins with regular progress updates.' },
  ];

  const coverFooter = location
    ? `${profile.companyName} | ${location}`
    : profile.companyName;
  const nextStepsFooter = location
    ? `${profile.companyName} | ${locationFull}<br/>This proposal is valid for 30 days from the date above.<br/>All engagements require a signed Services Agreement.`
    : `${profile.companyName}<br/>This proposal is valid for 30 days from the date above.<br/>All engagements require a signed Services Agreement.`;

  return {
    companyName: profile.companyName,
    companyShort: profile.companyName.split(' ')[0],
    location,
    locationFull,
    tagline: '',
    industry: profile.industry,
    proposal: {
      coverFooter,
      aboutParagraphs,
      aboutStats,
      nextSteps,
      nextStepsFooter,
    },
    contract: {
      providerName: profile.companyName,
      governingState: governingState || '',
    },
  };
}

// Shape stored by landing page SalesChat when visitor pastes their website URL
interface PreSignupProfile {
  companyName?: string;
  industry?: string;
  services?: string[];
  tone?: string;
  differentiator?: string;
  location?: string;
}

export default function OnboardingPage() {
  const [userName, setUserName] = useState('');
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [preSignupProfile, setPreSignupProfile] = useState<PreSignupProfile | null>(null);
  const router = useRouter();
  const supabase = useMemo(() => createBrowserClient(), []);

  // Hydrate from pre-signup profile saved by landing page chat
  useEffect(() => {
    try {
      const stored = localStorage.getItem('boots_presignup_profile');
      if (stored) {
        const parsed = JSON.parse(stored) as PreSignupProfile;
        if (parsed && typeof parsed === 'object') {
          setPreSignupProfile(parsed);
        }
        localStorage.removeItem('boots_presignup_profile');
      }
    } catch {
      // localStorage unavailable or corrupt data — continue without pre-fill
    }
  }, []);

  useEffect(() => {
    async function fetchUser() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const name = user.user_metadata?.full_name
            || user.user_metadata?.name
            || user.email?.split('@')[0]
            || '';
          setUserName(name.split(' ')[0]);

          // Check if onboarding is already complete in the DB (cookie may have been cleared)
          // Also check if branding exists — existing users who set up before the onboarding
          // gate was added will have branding but completed_onboarding = false
          const { data: org } = await supabase
            .from('organizations')
            .select('completed_onboarding, branding')
            .single();

          const hasBranding = org?.branding && typeof org.branding === 'object' && Object.keys(org.branding as Record<string, unknown>).length > 0;
          if (org?.completed_onboarding || hasBranding) {
            // Existing user with branding or completed onboarding — mark complete
            if (!org.completed_onboarding) {
              await fetch('/api/org', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ completed_onboarding: true }),
              });
            }
            // Re-hydrate the missing cookie so middleware stops redirecting
            document.cookie = 'x-onboarding-complete=true; path=/; max-age=31536000; SameSite=Lax';
            setRedirecting(true);
            setReady(true);
            router.replace('/dashboard');
            return;
          }
        }
      } catch { /* fallback to no name */ }
      setReady(true);
    }
    fetchUser();
  }, [supabase, router]);

  async function handleLogout() {
    await fetch('/api/auth', { method: 'DELETE' });
    document.cookie = 'x-onboarding-complete=; path=/; max-age=0';
    window.location.href = '/login';
  }

  async function handleOnboardingComplete(profile: BusinessProfile) {
    setSaving(true);
    try {
      // 1. Build and save branding to organizations table
      const branding = buildBrandingFromProfile(profile);
      const intelligenceSource = profile.websiteUrl
        ? 'website'
        : profile.linkedInText
          ? 'linkedin'
          : profile.manualDescription
            ? 'manual'
            : null;
      await fetch('/api/org', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profile.companyName,
          branding,
          completed_onboarding: true,
          website_url: profile.websiteUrl || null,
          intelligence_source: intelligenceSource,
        }),
      });

      // 2. Fire-and-forget website scrape if URL provided (runs ~30s in background)
      if (profile.websiteUrl) {
        fetch('/api/brain/onboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: profile.websiteUrl }),
        }).catch(() => {
          // Silent failure — enrichment is the fallback
        });
      }

      // 3. Enrich brain via AI — generates rich service descriptions,
      //    company profile, voice guidance, chatbot instructions, and pricing context.
      //    Falls back to thin entries if enrichment fails.
      //    Pass LinkedIn/manual text as additionalContext for deeper enrichment.
      const additionalContext = profile.linkedInText || profile.manualDescription || undefined;
      const enrichBody = { ...profile, additionalContext };
      const enrichRes = await fetch('/api/brain/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(enrichBody),
      });

      if (!enrichRes.ok) {
        // Enrichment failed — fall back to thin entries so user isn't left with nothing
        console.warn('[onboarding] Brain enrichment failed, saving thin entries as fallback');
        const voiceText = `Company: ${profile.companyName}. Industry: ${profile.industry}.${profile.location ? ` Location: ${profile.location}.` : ''} Tone: ${profile.tone}. ${profile.differentiator}`;
        await fetch('/api/settings/brain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content_type: 'voice', content_text: voiceText }),
        });
        for (const service of profile.services) {
          await fetch('/api/settings/brain', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content_type: 'service', content_text: `${service} — ${profile.industry} service offered by ${profile.companyName}${profile.location ? ` in ${profile.location}` : ''}` }),
          });
        }
        if (profile.pricing) {
          await fetch('/api/settings/brain', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content_type: 'pricing', content_text: `${profile.companyName} pricing: ${profile.pricing}` }),
          });
        }
      }

      // 3. Set onboarding cookie
      document.cookie = 'x-onboarding-complete=true; path=/; max-age=31536000; SameSite=Lax';

      // 4. Redirect to the welcome page — brain reveal + portal tour
      //    (Trust Ladder PRD Phase 2). Replaces the old /dashboard bounce.
      router.push('/welcome');
    } catch {
      setSaving(false);
    }
  }

  if (!ready || redirecting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3" style={{ background: 'var(--navy)' }}>
        <Loader2 size={24} className="text-[var(--gold)] animate-spin" />
        {redirecting && (
          <p className="text-white/60 text-sm">Redirecting to dashboard...</p>
        )}
      </div>
    );
  }

  if (showIntro) {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: 'var(--navy)' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <BootsLogo size="xl" variant="light" />
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-white/50 hover:text-white/80 hover:bg-white/10 rounded-lg transition-colors"
          >
            <LogOut size={14} />
            Log out
          </button>
        </div>

        {/* Intro card */}
        <div className="flex-1 flex items-center justify-center px-4 pb-8">
          <div className="w-full max-w-lg">
            {/* Icon */}
            <div className="flex justify-center mb-6">
              <BootsAvatarMark size={64} />
            </div>

            <h1 className="text-white text-2xl font-bold text-center mb-2">
              {userName ? `Welcome, ${userName}!` : 'Welcome!'}
            </h1>
            <p className="text-white/60 text-sm text-center mb-8">
              Before you build your first proposal, Boots needs about 2 minutes to learn your business.
            </p>

            {/* What happens card */}
            <div className="bg-white rounded-2xl p-6 mb-6 shadow-lg">
              <h2 className="text-[var(--navy)] font-bold text-sm mb-4 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[var(--gold)]" />
                What happens next
              </h2>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Brain size={16} className="text-amber-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Boots learns your business</p>
                    <p className="text-xs text-gray-500">Your industry, services, voice, and what makes you different. This powers every proposal.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <FileText size={16} className="text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Proposals that sound like you</p>
                    <p className="text-xs text-gray-500">No generic templates. Every proposal is written in your voice, with your services and positioning.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Settings size={16} className="text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">You stay in control</p>
                    <p className="text-xs text-gray-500">Review your profile at the end, and edit anything later in Settings.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* CTA */}
            <button
              type="button"
              onClick={() => setShowIntro(false)}
              className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-xl hover:bg-[var(--gold-dark)] transition-colors"
            >
              Let&apos;s get started
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-6 pb-4">
        <BootsLogo size="xl" variant="dark" />
        <div className="flex items-center gap-3">
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut size={14} />
            Log out
          </button>
        </div>
      </div>

      {/* Chat container */}
      <div className="flex-1 flex items-start justify-center px-4 pb-8">
        <div className="w-full max-w-2xl flex flex-col bg-[var(--navy)] border border-gray-200 shadow-lg rounded-2xl overflow-hidden" style={{ height: 'calc(100vh - 140px)' }}>
          {/* Chat header */}
          <div className="flex items-center gap-3 px-5 py-3 border-b border-white/10">
            <div className="w-2 h-2 bg-emerald-400 rounded-full" />
            <span className="text-sm font-semibold text-white">Boots AI</span>
            <span className="text-xs text-white/30">Online</span>
          </div>

          {/* Chat panel */}
          {saving ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4">
              <Loader2 size={32} className="text-[var(--gold)] animate-spin" />
              <p className="text-white/60 text-sm">Boots is building your Business Brain...</p>
            </div>
          ) : (
            <BootsChatPanel
              mode="onboarding"
              userName={userName}
              onOnboardingComplete={handleOnboardingComplete}
              preSignupProfile={preSignupProfile ?? undefined}
            />
          )}
        </div>
      </div>
    </div>
  );
}
