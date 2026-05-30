'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ClipboardList,
  LayoutTemplate,
  MessageSquare,
  Upload,
  X,
} from 'lucide-react';
import { BootsAvatarMark } from '@/components/BootsLogo';
import SkillsRow from '@/components/skills/SkillsRow';
import { applySkillLaunch, planSkillLaunch } from '@/lib/skills/launch-handler';
import type { Skill } from '@/lib/skills/types';

const WELCOME_BANNER_DISMISS_KEY = 'boots_welcome_tour_banner_dismissed';

interface Props {
  firstName: string;
  hasBrainData: boolean;
  showWelcomeBannerInitial: boolean;
  uploadDocsEnabled: boolean;
  initialSkills?: Skill[];
}

interface ActionCard {
  title: string;
  description: string;
  icon: typeof MessageSquare;
  iconBg: string;
  iconColor: string;
  href: string | null;
  disabled?: boolean;
  badge?: string;
  testId: string;
}

export default function ProposalCommandCenter({
  firstName,
  hasBrainData,
  showWelcomeBannerInitial,
  uploadDocsEnabled,
  initialSkills = [],
}: Props) {
  const router = useRouter();
  const [showWelcomeBanner, setShowWelcomeBanner] = useState(showWelcomeBannerInitial);
  const [catchAllInput, setCatchAllInput] = useState('');

  // Fuzzy-match the user's typed intent against existing skills.
  // Surfaces up to 2 matched chips above the submit button — Enter still
  // routes to chat?q= so we don't break current behavior (McDonald's discipline).
  const matchedSkills = useMemo(() => {
    const q = catchAllInput.trim().toLowerCase();
    if (q.length < 2 || initialSkills.length === 0) return [] as Skill[];
    return initialSkills
      .filter((s) => s.name.toLowerCase().includes(q))
      .slice(0, 2);
  }, [catchAllInput, initialSkills]);

  function launchSkill(skill: Skill) {
    const plan = planSkillLaunch(skill);
    applySkillLaunch(plan);
    void fetch(`/api/skills/${skill.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bump_usage: true }),
    }).catch(() => {
      // soft-fail — usage telemetry is best-effort
    });
    router.push(plan.route);
  }

  useEffect(() => {
    if (!showWelcomeBannerInitial) return;
    if (typeof window === 'undefined') return;
    const dismissed = window.localStorage.getItem(WELCOME_BANNER_DISMISS_KEY) === 'true';
    if (dismissed) setShowWelcomeBanner(false);
  }, [showWelcomeBannerInitial]);

  function dismissWelcomeBanner() {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(WELCOME_BANNER_DISMISS_KEY, 'true');
    }
    setShowWelcomeBanner(false);
  }

  function handleCatchAllSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = catchAllInput.trim();
    if (!trimmed) return;
    router.push(`/proposals/new/chat?q=${encodeURIComponent(trimmed)}`);
  }

  const cards: ActionCard[] = [
    {
      title: 'Chat with Boots',
      description: 'Talk it through. Boots asks the right questions and drafts when ready.',
      icon: MessageSquare,
      iconBg: 'bg-blue-50',
      iconColor: 'text-blue-600',
      href: '/proposals/new/chat',
      testId: 'card-chat',
    },
    {
      title: 'Paste Notes',
      description: 'Paste meeting notes, an email thread, or a brain dump. Boots extracts a Deal Brief.',
      icon: ClipboardList,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
      href: '/proposals/new/notes',
      testId: 'card-notes',
    },
    {
      title: 'Upload Docs',
      description: 'Drop transcripts, PDFs, or RFPs. Boots extracts a Deal Brief from your call materials.',
      icon: Upload,
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-600',
      href: uploadDocsEnabled ? '/proposals/new/upload' : null,
      disabled: !uploadDocsEnabled,
      badge: uploadDocsEnabled ? undefined : 'Coming soon',
      testId: 'card-upload',
    },
    {
      title: 'Build Template',
      description: 'Build a reusable template by hand. Manual — not auto-generated like the others.',
      icon: LayoutTemplate,
      iconBg: 'bg-purple-50',
      iconColor: 'text-purple-600',
      href: '/templates/new',
      testId: 'card-template',
    },
  ];

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <BootsAvatarMark size={44} />
        <h1 className="text-gray-900 font-bold text-2xl">
          Hey{firstName ? ` ${firstName}` : ''}. Welcome to Boots Portal.
        </h1>
      </div>

      {showWelcomeBanner && (
        <div
          data-testid="welcome-banner"
          className="mb-6 px-4 py-3 bg-[var(--navy)]/5 border border-[var(--navy)]/15 rounded-xl text-sm text-[var(--navy)] flex items-center gap-3"
        >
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

      {!hasBrainData && (
        <div
          data-testid="first-time-banner"
          className="mb-6 px-4 py-3 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-800"
        >
          Boots works best when it knows your business.{' '}
          <button
            onClick={() => router.push('/brain')}
            className="font-semibold underline hover:text-blue-900"
          >
            Train the Brain
          </button>{' '}
          to get smarter proposals.
        </div>
      )}

      <SkillsRow initialSkills={initialSkills} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6" data-testid="action-card-grid">
        {cards.map((card) => {
          const Icon = card.icon;
          const baseClass =
            'bg-white border border-gray-100 shadow-sm rounded-xl p-6 text-left flex flex-col transition-all';
          const interactiveClass = card.disabled
            ? 'opacity-60 cursor-not-allowed'
            : 'hover:shadow-md hover:border-gray-200 cursor-pointer';
          return (
            <button
              key={card.title}
              type="button"
              data-testid={card.testId}
              disabled={card.disabled}
              onClick={() => {
                if (card.disabled || !card.href) return;
                router.push(card.href);
              }}
              className={`${baseClass} ${interactiveClass}`}
            >
              <div className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center mb-4`}>
                <Icon size={20} className={card.iconColor} />
              </div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-gray-900 font-bold text-sm">{card.title}</h3>
                {card.badge && (
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">
                    {card.badge}
                  </span>
                )}
              </div>
              <p className="text-gray-500 text-xs leading-relaxed flex-1">{card.description}</p>
              {!card.disabled && (
                <div className="flex items-center gap-1 text-[var(--gold)] text-xs font-semibold mt-4">
                  Get started <ArrowRight size={12} />
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="text-center mb-6">
        <button
          type="button"
          onClick={() => router.push('/new')}
          className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
          data-testid="skip-to-blank"
        >
          Skip to blank editor
        </button>
      </div>

      <form onSubmit={handleCatchAllSubmit} className="max-w-xl">
        <label htmlFor="catchall-input" className="sr-only">
          Tell Boots what you need
        </label>
        {matchedSkills.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2" data-testid="catchall-matches">
            <span className="text-[11px] text-gray-400 self-center">Matches your skills:</span>
            {matchedSkills.map((skill) => (
              <button
                key={skill.id}
                type="button"
                onClick={() => launchSkill(skill)}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border border-[var(--gold)]/40 bg-[var(--gold)]/10 text-[var(--navy)] hover:bg-[var(--gold)]/20 transition-colors"
              >
                {skill.emoji && <span>{skill.emoji}</span>}
                <span>{skill.name}</span>
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 bg-white rounded-xl px-4 py-3 border border-gray-200 focus-within:border-[var(--gold)] focus-within:ring-1 focus-within:ring-[var(--gold)]/30 transition-all shadow-sm">
          <input
            id="catchall-input"
            type="text"
            value={catchAllInput}
            onChange={(e) => setCatchAllInput(e.target.value)}
            placeholder="Or just start typing what you need..."
            className="flex-1 bg-transparent text-sm text-gray-900 placeholder-gray-400 outline-none"
            data-testid="catchall-input"
          />
          <button
            type="submit"
            disabled={!catchAllInput.trim()}
            className="flex-shrink-0 px-3 py-1.5 rounded-lg bg-[var(--gold)] text-[var(--navy)] text-xs font-bold disabled:opacity-30 hover:bg-[var(--gold-dark)] transition-colors"
            data-testid="catchall-submit"
          >
            <ArrowRight size={14} />
          </button>
        </div>
      </form>
    </div>
  );
}
