'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MessageSquare, ClipboardList, Zap, LayoutTemplate, ArrowRight, X } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import { BootsAvatarMark } from '@/components/BootsLogo';
import { createBrowserClient } from '@/lib/supabase';

const WELCOME_BANNER_DISMISS_KEY = 'boots_welcome_tour_banner_dismissed';

export default function ProposalSelectorPage() {
  const router = useRouter();
  const [userName, setUserName] = useState('');
  const [hasBrainData, setHasBrainData] = useState<boolean | null>(null);
  const [showWelcomeBanner, setShowWelcomeBanner] = useState(false);
  const [catchAllInput, setCatchAllInput] = useState('');

  useEffect(() => {
    const supabase = createBrowserClient();
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: profile } = (await supabase
        .from('profiles')
        .select('full_name, active_org_id, completed_welcome_tour')
        .eq('id', user.id)
        .single()) as {
        data: {
          full_name: string | null;
          active_org_id: string | null;
          completed_welcome_tour: boolean | null;
        } | null;
      };
      setUserName(user.user_metadata?.full_name || profile?.full_name || '');

      if (profile?.active_org_id) {
        const { data: brain } = await supabase
          .from('org_brain')
          .select('id')
          .eq('org_id', profile.active_org_id)
          .limit(1);
        setHasBrainData(!!brain && brain.length > 0);
      } else {
        setHasBrainData(false);
      }

      // Trust Ladder PRD Phase 2: soft re-onboarding banner.
      // Show to existing users who've never seen the /welcome tour and
      // haven't already dismissed the banner on this device.
      if (profile && profile.completed_welcome_tour === false) {
        const dismissed =
          typeof window !== 'undefined' &&
          window.localStorage.getItem(WELCOME_BANNER_DISMISS_KEY) === 'true';
        setShowWelcomeBanner(!dismissed);
      }
    })();
  }, []);

  function dismissWelcomeBanner() {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(WELCOME_BANNER_DISMISS_KEY, 'true');
    }
    setShowWelcomeBanner(false);
  }

  function handleCatchAllSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!catchAllInput.trim()) return;
    router.push(`/proposals/new/chat?q=${encodeURIComponent(catchAllInput.trim())}`);
  }

  const cards = [
    {
      title: 'Chat to Proposal',
      description: 'Tell Boots about your project and get a polished proposal in minutes.',
      icon: MessageSquare,
      iconBg: 'bg-blue-50',
      iconColor: 'text-blue-600',
      href: '/proposals/new/chat',
    },
    {
      title: 'Notes to Proposal',
      description: 'Paste your scope notes, meeting notes, or RFP and let AI do the rest.',
      icon: ClipboardList,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
      href: '/proposals/new/notes',
    },
    {
      title: 'Agent to Proposal',
      description: 'Let AI agents research, strategize, and write your proposal end-to-end.',
      icon: Zap,
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-600',
      href: '/generate',
    },
    {
      title: 'Build Template',
      description: 'Chat with Boots AI to build a reusable template, then use the wizard to fill it in.',
      icon: LayoutTemplate,
      iconBg: 'bg-purple-50',
      iconColor: 'text-purple-600',
      href: '/templates/new',
    },
  ];

  const firstName = userName ? userName.split(' ')[0] : '';

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="dashboard" />

      <main className="max-w-5xl mx-auto px-8 py-12">
        {/* Greeting */}
        <div className="flex items-center gap-3 mb-8">
          <BootsAvatarMark size={44} />
          <h1 className="text-gray-900 font-bold text-2xl">
            Hey{firstName ? ` ${firstName}` : ''}. Welcome to Boots Portal.
          </h1>
        </div>

        {/* Welcome tour banner — existing users who haven't seen the brain-reveal tour */}
        {showWelcomeBanner && (
          <div className="mb-6 px-4 py-3 bg-[var(--navy)]/5 border border-[var(--navy)]/15 rounded-xl text-sm text-[var(--navy)] flex items-center gap-3">
            <span className="flex-1">
              <strong className="font-bold">New:</strong> See how Boots knows your business.{' '}
              <button
                type="button"
                onClick={() => router.push('/welcome')}
                className="font-semibold underline hover:text-[var(--navy)]/80"
              >
                Take the tour
              </button>
              {' '}&middot; If you hit any issues, use the <strong className="font-bold">Feedback</strong> button in the bottom-left corner.
            </span>
            <button
              type="button"
              onClick={dismissWelcomeBanner}
              aria-label="Dismiss welcome tour banner"
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* First-time user banner */}
        {hasBrainData === false && (
          <div className="mb-6 px-4 py-3 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-800">
            Boots works best when it knows your business.{' '}
            <button
              onClick={() => router.push('/settings/brain')}
              className="font-semibold underline hover:text-blue-900"
            >
              Train the Brain
            </button>{' '}
            to get smarter proposals.
          </div>
        )}

        {/* TemplatePicker removed: onSelect was a no-op — selection didn't flow to chat/notes/agent.
            Template Builder is now a standalone workflow — see the "Build Template" card below. */}

        {/* Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                onClick={() => router.push(card.href)}
                className="bg-white border border-gray-100 shadow-sm rounded-xl p-6 hover:shadow-md hover:border-gray-200 transition-all text-left flex flex-col"
              >
                <div className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center mb-4`}>
                  <Icon size={20} className={card.iconColor} />
                </div>
                <h3 className="text-gray-900 font-bold text-sm mb-1">{card.title}</h3>
                <p className="text-gray-500 text-xs leading-relaxed flex-1">{card.description}</p>
                <div className="flex items-center gap-1 text-[var(--gold)] text-xs font-semibold mt-4">
                  Get Started <ArrowRight size={12} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Skip link */}
        <div className="text-center mb-10">
          <button
            onClick={() => router.push('/new')}
            className="text-sm text-gray-400 hover:text-gray-600 transition-colors"
          >
            Skip to blank editor
          </button>
        </div>

        {/* Catch-all input */}
        <form onSubmit={handleCatchAllSubmit} className="max-w-xl mx-auto">
          <div className="flex items-center gap-2 bg-white rounded-xl px-4 py-3 border border-gray-200 focus-within:border-[var(--gold)] focus-within:ring-1 focus-within:ring-[var(--gold)]/30 transition-all shadow-sm">
            <input
              type="text"
              value={catchAllInput}
              onChange={(e) => setCatchAllInput(e.target.value)}
              placeholder="Or just start typing what you need..."
              className="flex-1 bg-transparent text-sm text-gray-900 placeholder-gray-400 outline-none"
            />
            <button
              type="submit"
              disabled={!catchAllInput.trim()}
              className="flex-shrink-0 px-3 py-1.5 rounded-lg bg-[var(--gold)] text-[var(--navy)] text-xs font-bold disabled:opacity-30 hover:bg-[var(--gold-dark)] transition-colors"
            >
              <ArrowRight size={14} />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
