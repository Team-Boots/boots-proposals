'use client';

import {
  Monitor, Heart, Megaphone, HardHat, GraduationCap, ShoppingBag,
  Scale, DollarSign, UtensilsCrossed, Home, Palette, MoreHorizontal,
  Briefcase, Smile, Zap, BookOpen, HandHeart, Sparkles, Check,
} from 'lucide-react';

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
                  : 'border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10 cursor-pointer'
            }`}
          >
            <Icon
              size={20}
              className={isSelected ? 'text-[var(--gold)]' : 'text-white/60'}
            />
            <span className={`text-xs font-medium leading-tight ${
              isSelected ? 'text-[var(--gold)]' : 'text-white/70'
            }`}>
              {card.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
