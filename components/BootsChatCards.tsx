'use client';

import {
  Monitor, Heart, Megaphone, HardHat, GraduationCap, ShoppingBag,
  Scale, DollarSign, UtensilsCrossed, Home, Palette, MoreHorizontal,
  Briefcase, Smile, Zap, BookOpen, HandHeart, Sparkles, Check,
  Factory, Landmark, User, Users, Building,
} from 'lucide-react';

// Color tokens — closed vocabulary the model emits via card.color.
// Keyed by token name, NOT by content value, so any slot question can pick a color.
export type ColorToken =
  | 'blue' | 'pink' | 'orange' | 'amber' | 'indigo' | 'emerald'
  | 'slate' | 'green' | 'red' | 'cyan' | 'purple' | 'rose' | 'gray';

const COLOR_MAP: Record<ColorToken, { border: string; text: string; bg: string }> = {
  blue:    { border: 'border-blue-300',    text: 'text-blue-500',    bg: 'bg-blue-50' },
  pink:    { border: 'border-pink-300',    text: 'text-pink-500',    bg: 'bg-pink-50' },
  orange:  { border: 'border-orange-300',  text: 'text-orange-500',  bg: 'bg-orange-50' },
  amber:   { border: 'border-amber-300',   text: 'text-amber-600',   bg: 'bg-amber-50' },
  indigo:  { border: 'border-indigo-300',  text: 'text-indigo-500',  bg: 'bg-indigo-50' },
  emerald: { border: 'border-emerald-300', text: 'text-emerald-500', bg: 'bg-emerald-50' },
  slate:   { border: 'border-slate-300',   text: 'text-slate-600',   bg: 'bg-slate-50' },
  green:   { border: 'border-green-300',   text: 'text-green-600',   bg: 'bg-green-50' },
  red:     { border: 'border-red-300',     text: 'text-red-500',     bg: 'bg-red-50' },
  cyan:    { border: 'border-cyan-300',    text: 'text-cyan-500',    bg: 'bg-cyan-50' },
  purple:  { border: 'border-purple-300',  text: 'text-purple-500',  bg: 'bg-purple-50' },
  rose:    { border: 'border-rose-300',    text: 'text-rose-500',    bg: 'bg-rose-50' },
  gray:    { border: 'border-gray-300',    text: 'text-gray-500',    bg: 'bg-gray-50' },
};

// Legacy fallback: maps the old content-string values (industries / tones / pricing
// prompts) to color tokens, so existing prompts that don't yet emit `color` keep
// rendering correctly. Once every surface emits `color` explicitly we can shrink
// or remove this map.
const VALUE_TO_TOKEN: Record<string, ColorToken> = {
  // Industries (consolidated buckets)
  technology: 'blue', healthcare: 'pink', professional_services: 'orange',
  construction: 'amber', manufacturing: 'red', real_estate: 'cyan',
  legal: 'slate', finance: 'green', education: 'indigo',
  retail: 'emerald', creative: 'purple', government_nonprofit: 'rose',
  other: 'gray',
  // Legacy industry values (kept for existing orgs)
  marketing: 'orange', food_bev: 'red',
  // Intelligence source (onboarding step 4)
  website_url: 'blue', linkedin_paste: 'indigo', manual: 'amber',
  // Communication tones
  professional: 'slate', friendly: 'amber', bold: 'red',
  technical: 'blue', warm: 'rose',
  // Ideal client
  solo: 'amber', small_business: 'blue', mid_size: 'indigo',
  enterprise: 'purple', consumers: 'emerald',
  // Pricing prompts
  yes: 'emerald', skip: 'gray',
  under_1k: 'green', '1k_5k': 'emerald', '5k_15k': 'blue',
  '15k_50k': 'indigo', '50k_plus': 'purple', hourly_retainer: 'cyan',
  varies: 'amber',
};

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  monitor: Monitor, heart: Heart, megaphone: Megaphone, hardhat: HardHat,
  graduation: GraduationCap, shopping: ShoppingBag, scale: Scale, dollar: DollarSign,
  utensils: UtensilsCrossed, home: Home, palette: Palette, more: MoreHorizontal,
  briefcase: Briefcase, smile: Smile, zap: Zap, book: BookOpen,
  handshake: HandHeart, sparkles: Sparkles, check: Check,
  factory: Factory, landmark: Landmark,
  user: User, users: Users, building: Building,
};

export interface ChatCard {
  icon: string;
  label: string;
  value: string;
  /** Optional color token. When present, takes precedence over the legacy value lookup. */
  color?: ColorToken;
}

interface BootsChatCardsProps {
  cards: ChatCard[];
  columns?: 3 | 4;
  onSelect: (value: string) => void;
  selected?: string;
  disabled?: boolean;
}

export default function BootsChatCards({ cards, columns = 3, onSelect, selected, disabled }: BootsChatCardsProps) {
  const gridClass = columns === 4
    ? 'grid grid-cols-2 sm:grid-cols-4 gap-2'
    : 'grid grid-cols-2 sm:grid-cols-3 gap-2';

  return (
    <div className={gridClass}>
      {cards.map((card) => {
        const Icon = ICON_MAP[card.icon] || MoreHorizontal;
        const isSelected = selected === card.value;
        const isFaded = disabled && !isSelected;
        // Resolve color: explicit token wins, legacy value lookup is the fallback,
        // unknown → neutral white/5 styling (existing behavior).
        const colorToken = card.color ?? VALUE_TO_TOKEN[card.value];
        const colors = colorToken ? COLOR_MAP[colorToken] : undefined;

        return (
          <button
            key={card.value}
            onClick={() => !disabled && onSelect(card.value)}
            disabled={disabled}
            className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center transition-all ${
              isSelected
                ? 'border-[var(--gold)] bg-[var(--gold)]/10 shadow-sm'
                : isFaded
                  ? 'border-white/5 bg-white/[0.02] opacity-30 cursor-default'
                  : colors
                    ? `${colors.border} ${colors.bg} hover:shadow-sm cursor-pointer`
                    : 'border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10 cursor-pointer'
            }`}
          >
            <Icon
              size={20}
              className={isSelected ? 'text-[var(--gold)]' : colors ? colors.text : 'text-white/60'}
            />
            <span className={`text-xs font-medium leading-tight ${
              isSelected ? 'text-[var(--gold)]' : colors ? colors.text : 'text-white/70'
            }`}>
              {card.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
