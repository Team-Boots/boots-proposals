'use client';

import { useRouter } from 'next/navigation';
import {
  Brain,
  Users,
  Palette,
  Wrench,
  MessageCircle,
  LayoutTemplate,
  UserPlus,
  ArrowRight,
  Lock,
  type LucideIcon,
} from 'lucide-react';
import { getTierLimits } from '@/lib/tier-limits';

interface TourCard {
  key: string;
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  title: string;
  description: string;
  href: string;
}

const CARDS: TourCard[] = [
  {
    key: 'brain',
    icon: Brain,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
    title: 'Business Brain',
    description:
      "Where Boots stores everything it knows about your business. Review, edit, and add context anytime.",
    href: '/settings/brain',
  },
  {
    key: 'clients',
    icon: Users,
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
    title: 'Clients',
    description:
      'Add clients to unlock pricing memory and relationship intelligence. Each client makes the next proposal smarter.',
    href: '/clients?returnTo=/welcome',
  },
  {
    key: 'branding',
    icon: Palette,
    iconBg: 'bg-pink-50',
    iconColor: 'text-pink-600',
    title: 'Branding',
    description: 'Logo, colors, and voice — what every proposal inherits.',
    href: '/settings/branding',
  },
  {
    key: 'services',
    icon: Wrench,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    title: 'Services',
    description:
      'Pre-filled from onboarding — review and edit your service catalog.',
    href: '/services',
  },
  {
    key: 'chatFaq',
    icon: MessageCircle,
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
    title: 'Chat Widget FAQ',
    description:
      'The support widget on your proposals pulls from here. Train it once, answer questions forever.',
    href: '/settings',
  },
  {
    key: 'templates',
    icon: LayoutTemplate,
    iconBg: 'bg-purple-50',
    iconColor: 'text-purple-600',
    title: 'Template Library',
    description: 'Build reusable templates for proposals, contracts, SOWs.',
    href: '/templates',
  },
  {
    key: 'team',
    icon: UserPlus,
    iconBg: 'bg-teal-50',
    iconColor: 'text-teal-600',
    title: 'Team',
    description: "Invite teammates. They'll each see their own welcome tour.",
    href: '/settings/team',
  },
];

interface Props {
  plan?: string;
}

function getPlanOverrides(plan: string): Record<string, { description: string; locked?: boolean }> {
  const limits = getTierLimits(plan);
  const overrides: Record<string, { description: string; locked?: boolean }> = {};

  if (limits.max_clients < Infinity) {
    overrides.clients = {
      description: `Add up to ${limits.max_clients} clients on your ${plan} plan. Each client makes proposals smarter.`,
    };
  }

  if (limits.max_members <= 1) {
    overrides.team = {
      description: 'Available on Starter plan. Upgrade to invite teammates.',
      locked: true,
    };
  }

  if (!limits.custom_branding) {
    overrides.branding = {
      description: 'Custom branding available on Starter plan. Upgrade to add your logo and colors.',
      locked: true,
    };
  }

  return overrides;
}

export default function PortalTourSection({ plan = 'free' }: Props) {
  const router = useRouter();
  const overrides = getPlanOverrides(plan);

  return (
    <div>
      <h2 className="text-xl font-bold text-[var(--navy)] mb-2">Your portal, at a glance</h2>
      <p className="text-sm text-gray-500 mb-5">
        Seven places where you can teach Boots more about your business.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {CARDS.map((card) => {
          const Icon = card.icon;
          const override = overrides[card.key];
          const locked = override?.locked;
          const description = override?.description ?? card.description;

          return (
            <button
              key={card.title}
              type="button"
              onClick={() => router.push(locked ? '/pricing' : card.href)}
              className={`border shadow-sm rounded-xl p-5 hover:shadow-md transition-all text-left flex flex-col ${
                locked
                  ? 'bg-gray-50 border-gray-200 opacity-75'
                  : 'bg-white border-gray-100 hover:border-gray-200'
              }`}
            >
              <div className="flex items-center gap-2 mb-3">
                <div
                  className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center`}
                >
                  <Icon size={20} className={card.iconColor} />
                </div>
                {locked && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    <Lock size={10} />
                    Upgrade
                  </span>
                )}
              </div>
              <h3 className="text-[var(--navy)] font-bold text-sm mb-1">{card.title}</h3>
              <p className="text-gray-500 text-xs leading-relaxed flex-1">{description}</p>
              <div className={`flex items-center gap-1 text-xs font-semibold mt-4 ${
                locked ? 'text-amber-600' : 'text-[var(--gold)]'
              }`}>
                {locked ? 'View plans' : 'Take me there'} <ArrowRight size={12} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
