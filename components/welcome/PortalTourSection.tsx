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
  type LucideIcon,
} from 'lucide-react';

interface TourCard {
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  title: string;
  description: string;
  href: string;
}

const CARDS: TourCard[] = [
  {
    icon: Brain,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
    title: 'Business Brain',
    description:
      "Where Boots stores everything it knows about your business. Review, edit, and add context anytime.",
    href: '/settings/brain',
  },
  {
    icon: Users,
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
    title: 'Clients',
    description:
      'Add clients to unlock pricing memory and relationship intelligence. Each client makes the next proposal smarter.',
    href: '/clients?returnTo=/welcome',
  },
  {
    icon: Palette,
    iconBg: 'bg-pink-50',
    iconColor: 'text-pink-600',
    title: 'Branding',
    description: 'Logo, colors, and voice — what every proposal inherits.',
    href: '/settings/branding',
  },
  {
    icon: Wrench,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
    title: 'Services',
    description:
      'Your service catalog. Boots references this when writing scope and pricing.',
    href: '/services',
  },
  {
    icon: MessageCircle,
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
    title: 'Chat Widget FAQ',
    description:
      'The support widget on your proposals pulls from here. Train it once, answer questions forever.',
    href: '/settings',
  },
  {
    icon: LayoutTemplate,
    iconBg: 'bg-purple-50',
    iconColor: 'text-purple-600',
    title: 'Template Library',
    description: 'Build reusable templates for proposals, contracts, SOWs.',
    href: '/templates',
  },
  {
    icon: UserPlus,
    iconBg: 'bg-teal-50',
    iconColor: 'text-teal-600',
    title: 'Team',
    description: "Invite teammates. They'll each see their own welcome tour.",
    href: '/settings/team',
  },
];

export default function PortalTourSection() {
  const router = useRouter();

  return (
    <div>
      <h2 className="text-xl font-bold text-[var(--navy)] mb-2">Your portal, at a glance</h2>
      <p className="text-sm text-gray-500 mb-5">
        Seven places where you can teach Boots more about your business.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              type="button"
              onClick={() => router.push(card.href)}
              className="bg-white border border-gray-100 shadow-sm rounded-xl p-5 hover:shadow-md hover:border-gray-200 transition-all text-left flex flex-col"
            >
              <div
                className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center mb-3`}
              >
                <Icon size={20} className={card.iconColor} />
              </div>
              <h3 className="text-[var(--navy)] font-bold text-sm mb-1">{card.title}</h3>
              <p className="text-gray-500 text-xs leading-relaxed flex-1">{card.description}</p>
              <div className="flex items-center gap-1 text-[var(--gold)] text-xs font-semibold mt-4">
                Take me there <ArrowRight size={12} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
