'use client';

import {
  Monitor, Heart, Megaphone, HardHat, GraduationCap, ShoppingBag,
  Scale, DollarSign, UtensilsCrossed, Home, Palette, MoreHorizontal,
  Briefcase, Smile, Zap, BookOpen, HandHeart, Sparkles, Check,
} from 'lucide-react';

// Color tints for industry/category cards (by value)
const COLOR_MAP: Record<string, { border: string; text: string; bg: string }> = {
  // Industries
  technology:  { border: 'border-blue-300',    text: 'text-blue-500',    bg: 'bg-blue-50' },
  healthcare:  { border: 'border-pink-300',    text: 'text-pink-500',    bg: 'bg-pink-50' },
  marketing:   { border: 'border-orange-300',  text: 'text-orange-500',  bg: 'bg-orange-50' },
  construction:{ border: 'border-amber-300',   text: 'text-amber-600',   bg: 'bg-amber-50' },
  education:   { border: 'border-indigo-300',  text: 'text-indigo-500',  bg: 'bg-indigo-50' },
  retail:      { border: 'border-emerald-300', text: 'text-emerald-500', bg: 'bg-emerald-50' },
  legal:       { border: 'border-slate-300',   text: 'text-slate-500',   bg: 'bg-slate-50' },
  finance:     { border: 'border-green-300',   text: 'text-green-600',   bg: 'bg-green-50' },
  food_bev:    { border: 'border-red-300',     text: 'text-red-500',     bg: 'bg-red-50' },
  real_estate: { border: 'border-cyan-300',    text: 'text-cyan-500',    bg: 'bg-cyan-50' },
  creative:    { border: 'border-purple-300',  text: 'text-purple-500',  bg: 'bg-purple-50' },
  other:       { border: 'border-gray-300',    text: 'text-gray-500',    bg: 'bg-gray-50' },
  // Communication tones
  professional:{ border: 'border-slate-300',   text: 'text-slate-600',   bg: 'bg-slate-50' },
  friendly:    { border: 'border-amber-300',   text: 'text-amber-600',   bg: 'bg-amber-50' },
  bold:        { border: 'border-red-300',     text: 'text-red-500',     bg: 'bg-red-50' },
  technical:   { border: 'border-blue-300',    text: 'text-blue-500',    bg: 'bg-blue-50' },
  warm:        { border: 'border-rose-300',    text: 'text-rose-500',    bg: 'bg-rose-50' },
  // Pricing prompts
  yes:         { border: 'border-emerald-300', text: 'text-emerald-500', bg: 'bg-emerald-50' },
  skip:        { border: 'border-gray-300',    text: 'text-gray-500',    bg: 'bg-gray-50' },
};

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  monitor: Monitor, heart: Heart, megaphone: Megaphone, hardhat: HardHat,
  graduation: GraduationCap, shopping: ShoppingBag, scale: Scale, dollar: DollarSign,
  utensils: UtensilsCrossed, home: Home, palette: Palette, more: MoreHorizontal,
  briefcase: Briefcase, smile: Smile, zap: Zap, book: BookOpen,
  handshake: HandHeart, sparkles: Sparkles, check: Check,
};

export interface ChatCard {
  icon: string;
  label: string;
  value: string;
  color?: string;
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
        const colors = COLOR_MAP[card.value];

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
