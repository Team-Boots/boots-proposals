'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  Brain,
  Users,
  Palette,
  Wrench,
  MessageSquare,
  FileText,
  LayoutTemplate,
  ChevronUp,
  X,
  Zap,
} from 'lucide-react';
import { useTrustLadder, type TrustLadderStatus } from '@/lib/hooks/useTrustLadder';
import TrustLadderItem from './TrustLadderItem';

const DISMISS_KEY = 'trust-ladder-dismissed-until';
const DISMISS_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24h

// Paths where the checklist should never appear. Kept in sync with
// BootsChatBubble's hidden list, plus /welcome and /onboarding per PRD §4 P3.
const HIDDEN_PATHS = new Set<string>([
  '/',
  '/login',
  '/signup',
  '/pricing',
  '/terms',
  '/privacy',
  '/onboarding',
  '/welcome',
]);

const HIDDEN_PREFIXES = ['/p/', '/c/', '/r/', '/api/'];

type ChecklistKey = keyof TrustLadderStatus;

interface ChecklistItemConfig {
  key: ChecklistKey;
  title: string;
  description: string;
  href: string;
  icon: typeof Brain;
  bonus?: boolean;
}

// Order matches PRD §4 Phase 3 — items 1–6 are required, item 7 is bonus.
const ITEMS: ChecklistItemConfig[] = [
  {
    key: 'brain',
    title: 'Train your business brain',
    description: 'Boots learns your voice, services, and positioning from this.',
    href: '/settings/brain',
    icon: Brain,
  },
  {
    key: 'clients',
    title: 'Add your first client',
    description: 'Each client unlocks pricing memory and relationship context.',
    href: '/clients',
    icon: Users,
  },
  {
    key: 'branding',
    title: 'Set up branding',
    description: 'Logo and brand colors every proposal inherits.',
    href: '/settings/branding',
    icon: Palette,
  },
  {
    key: 'services',
    title: 'Review your services',
    description: 'Pre-filled from onboarding — review and edit your catalog.',
    href: '/services',
    icon: Wrench,
  },
  {
    key: 'chatFaq',
    title: 'Train your chat widget FAQ',
    description: 'Answers questions on your live proposals automatically.',
    href: '/settings#chatbot',
    icon: MessageSquare,
  },
  {
    key: 'proposals',
    title: 'Create your first proposal',
    description: 'The payoff — everything above makes this one sharper.',
    href: '/proposals/new',
    icon: FileText,
  },
  {
    key: 'templates',
    title: 'Customize a template',
    description: 'Optional — for users migrating from PandaDoc or Proposify.',
    href: '/templates/new',
    icon: LayoutTemplate,
    bonus: true,
  },
];

function getVisibleItems(plan: string): ChecklistItemConfig[] {
  if (plan === 'free') return ITEMS.filter((i) => i.key !== 'branding');
  return ITEMS;
}

function shouldHideForPath(pathname: string): boolean {
  if (HIDDEN_PATHS.has(pathname)) return true;
  return HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const stored = window.localStorage.getItem(DISMISS_KEY);
    if (!stored) return false;
    const until = new Date(stored).getTime();
    if (Number.isNaN(until)) return false;
    if (until > Date.now()) return true;
    // Expired — clean it up
    window.localStorage.removeItem(DISMISS_KEY);
    return false;
  } catch {
    return false;
  }
}

function dismissFor24h(): void {
  if (typeof window === 'undefined') return;
  try {
    const until = new Date(Date.now() + DISMISS_COOLDOWN_MS).toISOString();
    window.localStorage.setItem(DISMISS_KEY, until);
  } catch {
    // localStorage may be disabled — fail silently, state stays session-only
  }
}

export default function TrustLadderChecklist() {
  const pathname = usePathname();
  const { status, unauthenticated } = useTrustLadder();
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Read localStorage after mount to avoid SSR/hydration mismatch
  useEffect(() => {
    setHydrated(true);
    setDismissed(isDismissed());
  }, []);

  const visibleItems = useMemo(() => {
    if (!status) return ITEMS;
    return getVisibleItems(status.plan);
  }, [status]);

  const requiredItems = useMemo(() => visibleItems.filter((i) => !i.bonus), [visibleItems]);

  const requiredComplete = useMemo(() => {
    if (!status) return 0;
    return requiredItems.filter((i) => status[i.key]).length;
  }, [status, requiredItems]);

  const allRequiredDone = status ? requiredComplete === requiredItems.length : false;

  // --- Visibility gates (order matters) ---
  if (!hydrated) return null;
  if (shouldHideForPath(pathname)) return null;
  if (unauthenticated) return null;
  if (!status) return null; // still loading first payload
  if (dismissed) return null;
  if (allRequiredDone) return null;

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    dismissFor24h();
    setDismissed(true);
  };

  // Collapsed pill
  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="fixed bottom-20 right-4 z-40 flex items-center gap-2 rounded-full border-2 border-[var(--gold)] bg-white px-4 py-2.5 shadow-lg hover:shadow-xl transition-shadow"
        aria-label={`Setup progress: ${requiredComplete} of ${requiredItems.length} complete`}
      >
        <Zap size={16} className="text-[var(--gold)]" fill="currentColor" />
        <span className="text-sm font-bold text-[var(--navy)]">
          Setup · {requiredComplete}/{requiredItems.length}
        </span>
        <ChevronUp size={14} className="text-gray-500" />
      </button>
    );
  }

  // Expanded panel
  return (
    <div
      className="fixed bottom-20 right-4 z-40 w-[360px] max-w-[calc(100vw-32px)] max-h-[70vh] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl flex flex-col"
      role="region"
      aria-label="Setup checklist"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 bg-[var(--navy)] px-4 py-3">
        <div className="flex items-center gap-2">
          <Zap size={16} className="text-[var(--gold)]" fill="currentColor" />
          <span className="text-sm font-bold uppercase tracking-wider text-white">
            Setup · {requiredComplete}/{requiredItems.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleDismiss}
            className="rounded p-1 text-gray-400 hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Dismiss for 24 hours"
            title="Dismiss for 24 hours"
          >
            <X size={14} />
          </button>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="rounded p-1 text-gray-400 hover:bg-white/10 hover:text-white transition-colors rotate-180"
            aria-label="Collapse"
            title="Collapse"
          >
            <ChevronUp size={14} />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-2">
        <p className="px-3 pt-2 pb-3 text-xs text-gray-500">
          Finish setup so Boots can write proposals that actually sound like your business.
        </p>
        <div className="space-y-0.5">
          {visibleItems.map((item) => (
            <TrustLadderItem
              key={item.key}
              icon={item.icon}
              title={item.title}
              description={item.description}
              href={item.href}
              complete={Boolean(status[item.key])}
              bonus={item.bonus}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
