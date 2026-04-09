'use client';

import Link from 'next/link';
import { Check } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface TrustLadderItemProps {
  icon: LucideIcon;
  title: string;
  description: string;
  href: string;
  complete: boolean;
  bonus?: boolean;
}

export default function TrustLadderItem({
  icon: Icon,
  title,
  description,
  href,
  complete,
  bonus = false,
}: TrustLadderItemProps) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-gray-50 transition-colors"
    >
      <div
        className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
          complete
            ? 'border-[var(--gold)] bg-[var(--gold)]'
            : 'border-gray-300 bg-white group-hover:border-[var(--gold)]'
        }`}
        aria-hidden="true"
      >
        {complete && <Check size={12} strokeWidth={3} className="text-[var(--navy)]" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <Icon
            size={14}
            className={complete ? 'text-gray-400' : 'text-[var(--gold)]'}
          />
          <span
            className={`text-sm font-semibold ${
              complete ? 'text-gray-400 line-through' : 'text-gray-900'
            }`}
          >
            {title}
          </span>
          {bonus && (
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Bonus
            </span>
          )}
        </div>
        {!complete && (
          <p className="mt-0.5 text-xs leading-snug text-gray-500">{description}</p>
        )}
      </div>
    </Link>
  );
}
