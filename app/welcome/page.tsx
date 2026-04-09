'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Loader2, ArrowRight } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import { BootsAvatarMark } from '@/components/BootsLogo';
import { createBrowserClient } from '@/lib/supabase';
import BrainRevealCard, { type BrainRevealData } from '@/components/welcome/BrainRevealCard';
import PortalTourSection from '@/components/welcome/PortalTourSection';

// Shape of the organizations.branding JSON we care about for the reveal.
// Intentionally loose — the column is Json in the DB and the types.ts schema
// can't enforce structure. We only read fields we know exist.
interface OrgBrandingLike {
  companyName?: string;
  location?: string;
  tagline?: string;
}

// org_brain entries we want to surface
interface BrainEntry {
  content_type: string;
  content_text: string;
}

export default function WelcomePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [plan, setPlan] = useState('free');
  const [brainData, setBrainData] = useState<BrainRevealData | null>(null);

  useEffect(() => {
    const supabase = createBrowserClient();

    (async () => {
      try {
        // 1. User + first name
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.replace('/login');
          return;
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, active_org_id')
          .eq('id', user.id)
          .single();

        const fullName = user.user_metadata?.full_name || profile?.full_name || '';
        setFirstName(fullName ? fullName.split(' ')[0] : '');

        if (!profile?.active_org_id) {
          // No org — shouldn't happen post-onboarding but degrade gracefully
          setBrainData(emptyBrain());
          return;
        }

        // 2. Organization row
        const { data: orgRow } = (await supabase
          .from('organizations')
          .select('name, branding, website_url, intelligence_source, plan')
          .eq('id', profile.active_org_id)
          .single()) as {
          data: {
            name: string | null;
            branding: unknown;
            website_url: string | null;
            intelligence_source: string | null;
            plan: string | null;
          } | null;
        };

        setPlan(orgRow?.plan || 'free');

        // 3. Brain entries grouped by content_type
        const { data: brainRows } = await supabase
          .from('org_brain')
          .select('content_type, content_text')
          .eq('org_id', profile.active_org_id);

        const entries: BrainEntry[] = brainRows || [];

        // 4. Synthesize the reveal data
        const branding = (orgRow?.branding as OrgBrandingLike) || {};
        const services = entries
          .filter((e) => e.content_type === 'service')
          .map((e) => firstSentence(e.content_text));
        const voice = entries.find((e) => e.content_type === 'voice')?.content_text;
        const pricing = entries.find((e) => e.content_type === 'pricing')?.content_text;

        setBrainData({
          companyName: branding.companyName || orgRow?.name || null,
          industry: branding.tagline || branding.location || null,
          tone: voice ? firstSentence(voice) : null,
          services,
          pricing: pricing ? firstSentence(pricing) : null,
          intelligenceSource: normalizeSource(orgRow?.intelligence_source),
          sourceDetail: extractDomain(orgRow?.website_url),
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  async function handleFinish(destination: '/proposals/new' | '/settings/brain') {
    setFinishing(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed_welcome_tour: true }),
      });
      if (!res.ok) {
        // Not fatal — user still gets routed. Log and move on.
        console.warn('[welcome] Failed to mark tour complete:', res.status);
        toast.error("Couldn't save your progress, but you can keep going.");
      }
      router.push(destination);
    } finally {
      setFinishing(false);
    }
  }

  if (loading || !brainData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--apple-gray)]">
        <Loader2 size={24} className="text-[var(--gold)] animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="dashboard" />

      <main className="max-w-4xl mx-auto px-6 sm:px-8 py-10 sm:py-14">
        {/* Hero */}
        <div className="flex items-center gap-3 mb-3">
          <BootsAvatarMark size={44} />
          <div>
            <h1 className="text-gray-900 font-bold text-2xl sm:text-3xl">
              Boots is ready{firstName ? `, ${firstName}` : ''}.
            </h1>
          </div>
        </div>
        <p className="text-gray-500 text-sm sm:text-base mb-8 pl-[56px]">
          Here&apos;s what I just set up for you.
        </p>

        {/* Brain reveal */}
        <section className="mb-12">
          <BrainRevealCard data={brainData} />
        </section>

        {/* Portal tour */}
        <section className="mb-12">
          <PortalTourSection plan={plan} />
        </section>

        {/* Footer CTAs */}
        <section className="flex flex-col items-center gap-3 pt-4">
          <button
            type="button"
            onClick={() => handleFinish('/proposals/new')}
            disabled={finishing}
            className="flex items-center gap-2 px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-xl hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
          >
            {finishing && <Loader2 size={14} className="animate-spin" />}
            Got it — let&apos;s build my first proposal
            <ArrowRight size={14} />
          </button>
          <button
            type="button"
            onClick={() => handleFinish('/proposals/new')}
            disabled={finishing}
            className="text-sm text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
          >
            I&apos;ll explore on my own
          </button>
        </section>
      </main>
    </div>
  );
}

// --- helpers ---

function emptyBrain(): BrainRevealData {
  return {
    companyName: null,
    industry: null,
    tone: null,
    services: [],
    pricing: null,
    intelligenceSource: null,
    sourceDetail: null,
  };
}

function firstSentence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^[^.!?\n]+[.!?]?/);
  const first = match ? match[0] : trimmed;
  return first.length > 120 ? first.slice(0, 117) + '…' : first;
}

function normalizeSource(src: string | null | undefined): BrainRevealData['intelligenceSource'] {
  if (src === 'website' || src === 'linkedin' || src === 'manual') return src;
  return null;
}

function extractDomain(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.startsWith('http') ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}
